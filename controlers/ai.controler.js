import { badRequest, successResponse } from "../utils/responseHandler.js";
import { generateJson } from "../services/ai/gemini.js";
import {
  analyseDataPrompt,
  analysePdfPrompt,
  clean,
  experiencePrompt,
  fixResumePrompt,
  projectPrompt,
  summaryPrompt,
} from "../services/ai/prompts.js";

/** Run a prompt and send the JSON back; AI failures become readable 5xx messages. */
const reply = async (res, input) => {
  try {
    return successResponse(res, await generateJson(input), "Generated");
  } catch (err) {
    return res.status(err.status || 503).json({ success: false, message: err.message });
  }
};

const isObject = (v) => v && typeof v === "object" && !Array.isArray(v);

export const summary = (req, res) => {
  const jobTitle = clean(req.body?.jobTitle, 150);
  if (!jobTitle) return badRequest(res, "Add your job title first");
  return reply(res, { prompt: summaryPrompt({ jobTitle }) });
};

export const experience = (req, res) => {
  const body = req.body || {};
  if (!clean(body.position)) return badRequest(res, "Add a position first");
  return reply(res, { prompt: experiencePrompt(body) });
};

export const project = (req, res) => {
  const body = req.body || {};
  if (!clean(body.name)) return badRequest(res, "Add a project name first");
  return reply(res, { prompt: projectPrompt(body) });
};

/** multipart: "cv" (PDF file) + optional "target" text */
export const analysePdf = (req, res) => {
  if (!req.file?.buffer?.length) return badRequest(res, "Upload your CV as a PDF");
  return reply(res, {
    prompt: analysePdfPrompt({ target: req.body?.target }),
    file: { mimeType: "application/pdf", data: req.file.buffer.toString("base64") },
    temperature: 0.3,
  });
};

/** { resume, target? } — score resume data already in the builder */
export const analyseData = (req, res) => {
  const { resume, target } = req.body || {};
  if (!isObject(resume)) return badRequest(res, "resume is required");
  return reply(res, { prompt: analyseDataPrompt({ resume, target }), temperature: 0.3 });
};

/** { resume, analysis, target? } — rewrite and re-score in one call */
export const fix = (req, res) => {
  const { resume, analysis, target } = req.body || {};
  if (!isObject(resume)) return badRequest(res, "resume is required");
  return reply(res, {
    prompt: fixResumePrompt({ resume, analysis: isObject(analysis) ? analysis : {}, target }),
    temperature: 0.4,
  });
};
