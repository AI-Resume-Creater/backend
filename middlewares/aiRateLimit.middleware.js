/**
 * Per-user limit on AI requests, so one account can't run up the Gemini bill.
 * In-memory: fine for a single server process; resets on restart.
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = Number(process.env.AI_MAX_REQUESTS_PER_10_MIN) || 30;

const hits = new Map(); // userId -> timestamps (ms)

export const aiRateLimit = (req, res, next) => {
  const now = Date.now();
  const key = String(req.userId);
  const recent = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);

  if (recent.length >= MAX_REQUESTS) {
    const retryAfter = Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
    res.set("Retry-After", String(retryAfter));
    return res.status(429).json({
      success: false,
      message: `Too many AI requests. Please wait ${Math.ceil(retryAfter / 60)} min and try again.`,
    });
  }

  recent.push(now);
  hits.set(key, recent);
  next();
};
