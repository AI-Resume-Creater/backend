import { badRequest } from "../utils/responseHandler.js";
import { generateJson } from "../services/ai/gemini.js";
import { getAiUsage, refundAiUse, reserveAiUse } from "../services/ai/quota.js";
import {
  analyseDataPrompt,
  analysePdfPrompt,
  clean,
  experiencePrompt,
  fixResumePrompt,
  keywordsPrompt,
  projectPrompt,
  summaryPrompt,
} from "../services/ai/prompts.js";

const resetTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: process.env.AI_QUOTA_TZ || "Asia/Kolkata",
  });

/**
 * Take one of the user's daily AI uses, run the prompt and send the JSON back.
 * Every response carries `usage` ({ limit, used, remaining, resetsAt }) for the UI.
 * A failed AI call gives the use back, so users only pay for results.
 */
const reply = async (req, res, input, transform = (d) => d) => {
  const quota = await reserveAiUse(req.userId);
  if (!quota.ok) {
    return res.status(429).json({
      success: false,
      message: `You've used all ${quota.usage.limit} AI requests for today. They reset at ${resetTime(quota.usage.resetsAt)}.`,
      usage: quota.usage,
    });
  }
  try {
    const data = transform(await generateJson(input));
    return res.json({ success: true, message: "Generated", data, usage: quota.usage });
  } catch (err) {
    const usage = await refundAiUse(req.userId);
    return res.status(err.status || 503).json({ success: false, message: err.message, usage });
  }
};

/** GET: today's AI allowance (doesn't use any). */
export const usage = async (req, res) =>
  res.json({ success: true, message: "AI usage", data: await getAiUsage(req.userId) });

const isObject = (v) => v && typeof v === "object" && !Array.isArray(v);

/** Keep only short, de-duplicated keyword strings from the model. */
const cleanKeywords = (v) => [
  ...new Map(
    (Array.isArray(v) ? v : [])
      .map((k) => clean(typeof k === "string" ? k : k?.name, 60))
      .filter(Boolean)
      .map((k) => [k.toLowerCase(), k])
  ).values(),
].slice(0, 20);

const withKeywords = (data) => ({ ...data, keywords: cleanKeywords(data?.keywords) });

/** All text the user has entered, lower-cased, for "is this keyword already there?" checks. */
const resumeText = (resume) =>
  isObject(resume)
    ? clean(JSON.stringify(resume).replace(/"[a-zA-Z]+":/g, " "), 50000).toLowerCase()
    : "";

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mentions = (text, keyword) =>
  new RegExp(`(^|[^a-z0-9])${escapeRe(keyword.toLowerCase())}($|[^a-z0-9])`).test(text);

/** { jobTitle, target?, resume? } → summaries grounded in the user's data + keywords */
export const summary = (req, res) => {
  const { target, resume } = req.body || {};
  const jobTitle = clean(req.body?.jobTitle, 150);
  if (!jobTitle) return badRequest(res, "Add your job title first");
  return reply(
    req,
    res,
    { prompt: summaryPrompt({ jobTitle, target, resume: isObject(resume) ? resume : {} }) },
    withKeywords
  );
};

/**
 * { jobTitle, target?, resume? } → { keywords: [{ name, category, reason, inResume }] }
 * `inResume` is checked here against the user's actual text, not guessed by the model.
 */
export const keywords = (req, res) => {
  const { target, resume } = req.body || {};
  const jobTitle = clean(req.body?.jobTitle, 150);
  if (!jobTitle) return badRequest(res, "Add your job title first");
  const text = resumeText(resume);
  return reply(
    req,
    res,
    { prompt: keywordsPrompt({ jobTitle, target, resume: isObject(resume) ? resume : {} }), temperature: 0.3 },
    (data) => {
      const seen = new Set();
      const list = (Array.isArray(data?.keywords) ? data.keywords : [])
        .map((k) => ({
          name: clean(k?.name ?? k, 60),
          category: ["hard", "tool", "soft"].includes(k?.category) ? k.category : "hard",
          reason: clean(k?.reason, 120),
        }))
        .filter((k) => k.name && !seen.has(k.name.toLowerCase()) && seen.add(k.name.toLowerCase()))
        .slice(0, 20)
        .map((k) => ({ ...k, inResume: Boolean(text) && mentions(text, k.name) }));
      return { keywords: list };
    }
  );
};

export const experience = (req, res) => {
  const body = req.body || {};
  if (!clean(body.position)) return badRequest(res, "Add a position first");
  return reply(req, res, { prompt: experiencePrompt(body) }, withKeywords);
};

export const project = (req, res) => {
  const body = req.body || {};
  if (!clean(body.name)) return badRequest(res, "Add a project name first");
  return reply(req, res, { prompt: projectPrompt(body) }, withKeywords);
};

/** multipart: "cv" (PDF file) + optional "target" text */
export const analysePdf = (req, res) => {
  if (!req.file?.buffer?.length) return badRequest(res, "Upload your CV as a PDF");
  return reply(req, res, {
    prompt: analysePdfPrompt({ target: req.body?.target }),
    file: { mimeType: "application/pdf", data: req.file.buffer.toString("base64") },
    temperature: 0.3,
  });
};

/** { resume, target? } — score resume data already in the builder */
export const analyseData = (req, res) => {
  const { resume, target } = req.body || {};
  if (!isObject(resume)) return badRequest(res, "resume is required");
  return reply(req, res, { prompt: analyseDataPrompt({ resume, target }), temperature: 0.3 });
};

/** { resume, analysis, target? } — rewrite and re-score in one call */
export const fix = (req, res) => {
  const { resume, analysis, target } = req.body || {};
  if (!isObject(resume)) return badRequest(res, "resume is required");
  return reply(req, res, {
    prompt: fixResumePrompt({ resume, analysis: isObject(analysis) ? analysis : {}, target }),
    temperature: 0.4,
  });
};
