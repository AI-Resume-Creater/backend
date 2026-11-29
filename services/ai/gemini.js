import { GoogleGenAI } from "@google/genai";

/*
 * Gemini access lives only on the server: the API key never reaches the browser.
 *
 * Speed notes (measured on the same CV-scoring prompt, Nov 2026):
 *   gemini-3.8-flash  ~100-120 s (newest model, heavily loaded; often 503)
 *   gemini-3.6-flash  ~8 s
 *   gemini-3.5-flash  ~6 s      <- default
 * Thinking is set to LOW: these are structured writing tasks, and thinking
 * tokens add latency without improving the JSON we get back.
 */

const DEFAULT_MODELS = ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-flash-latest"];

/** Model order to try: GEMINI_MODEL first (if set), then the defaults. */
const modelChain = () => {
  const preferred = (process.env.GEMINI_MODEL || "").trim();
  return [...new Set([preferred, ...DEFAULT_MODELS].filter(Boolean))];
};

const ATTEMPT_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 60_000;

let client = null;
const getClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error("AI is not configured on the server (GEMINI_API_KEY is missing).");
    err.status = 503;
    err.expose = true; // our own message: safe to show the user
    throw err;
  }
  // JSON mode and the "-latest" aliases are only on v1beta.
  if (!client) client = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
  return client;
};

const statusOf = (error) => {
  if (typeof error?.status === "number") return error.status;
  const m = /"code":\s*(\d{3})/.exec(error?.message || "");
  return m ? Number(m[1]) : 0;
};

/** Worth trying the next model: retired, overloaded, rate-limited, or too slow. */
const shouldTryNextModel = (error) =>
  [404, 429, 500, 503, 504].includes(statusOf(error)) ||
  error?.name === "AbortError" ||
  /timed? ?out|deadline|NOT_FOUND|UNAVAILABLE|RESOURCE_EXHAUSTED/i.test(error?.message || "");

/** Parse JSON even if the model wrapped it in ```json fences. */
const parseJson = (text = "") =>
  JSON.parse(
    text
      .replace(/^\s*```(?:json)?\s*/i, "")
      .replace(/\s*```\s*$/, "")
      .trim()
  );

/**
 * Runs a prompt and resolves with the parsed JSON reply.
 * `file` (optional): { mimeType, data: base64 } sent alongside the prompt.
 */
export const generateJson = async ({ prompt, file, temperature = 0.7 }) => {
  const contents = file
    ? [
        {
          role: "user",
          parts: [{ inlineData: { mimeType: file.mimeType, data: file.data } }, { text: prompt }],
        },
      ]
    : prompt;

  let lastError;
  for (const model of modelChain()) {
    const started = Date.now();
    try {
      const response = await getClient().models.generateContent({
        model,
        contents,
        config: {
          temperature,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: "LOW" },
          httpOptions: { timeout: ATTEMPT_TIMEOUT_MS },
        },
      });
      console.log(`[ai] ${model} answered in ${((Date.now() - started) / 1000).toFixed(1)}s`);
      try {
        return parseJson(response.text);
      } catch {
        const err = new Error("AI returned an unexpected format. Please try again.");
        err.status = 502;
        err.expose = true;
        throw err;
      }
    } catch (error) {
      lastError = error;
      if (error.status === 502 || !shouldTryNextModel(error)) break;
      console.warn(
        `[ai] ${model} failed after ${((Date.now() - started) / 1000).toFixed(1)}s ` +
          `(${statusOf(error) || error.name}); trying the next model`
      );
    }
  }

  console.error("[ai] generation failed:", lastError?.message);
  // Only our own messages are shown as-is; Google's raw error JSON is replaced.
  const err = new Error(
    lastError?.expose
      ? lastError.message
      : "The AI service is busy right now. Please try again in a moment."
  );
  err.status = lastError?.status === 502 ? 502 : 503;
  throw err;
};
