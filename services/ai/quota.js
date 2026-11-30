import { AiUsage } from "../../models/index.js";

/*
 * Daily AI allowance per user (default 5), stored in MongoDB so it survives
 * restarts and Render's sleep. Only successful generations count: a use is
 * reserved before calling Gemini and given back if the call fails.
 *
 *   AI_DAILY_LIMIT=5              uses per user per day
 *   AI_QUOTA_TZ=Asia/Kolkata      the day resets at midnight in this time zone
 */
const LIMIT = () => Math.max(0, Number(process.env.AI_DAILY_LIMIT ?? 5) || 0);
const TZ = () => process.env.AI_QUOTA_TZ || "Asia/Kolkata";

/** "2026-11-30" in the quota time zone. */
const dayKey = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

/** The moment the current quota day ends (next local midnight), found by binary search. */
const nextReset = (now = new Date()) => {
  const today = dayKey(now);
  let lo = now.getTime();
  let hi = lo + 26 * 60 * 60 * 1000; // a day can be up to 25 h with DST
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (dayKey(new Date(mid)) === today) lo = mid;
    else hi = mid;
  }
  return new Date(hi);
};

const usageJson = (used) => {
  const limit = LIMIT();
  return {
    limit,
    used: Math.min(used, limit),
    remaining: Math.max(0, limit - used),
    resetsAt: nextReset().toISOString(),
  };
};

/** Current usage for the user (does not consume anything). */
export const getAiUsage = async (userId) => {
  const doc = await AiUsage.findOne({ user: userId, day: dayKey() }).lean();
  return usageJson(doc?.count || 0);
};

/**
 * Atomically take one use. Resolves { ok: true, usage } or { ok: false, usage }
 * when today's allowance is already spent. Safe under concurrent requests.
 */
export const reserveAiUse = async (userId) => {
  const day = dayKey();
  const limit = LIMIT();
  if (limit === 0) return { ok: false, usage: usageJson(0) };
  try {
    const doc = await AiUsage.findOneAndUpdate(
      { user: userId, day, count: { $lt: limit } },
      {
        $inc: { count: 1 },
        // Keep records a couple of days for support, then let MongoDB delete them.
        $setOnInsert: { expireAt: new Date(nextReset().getTime() + 2 * 864e5) },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();
    return { ok: true, usage: usageJson(doc.count) };
  } catch (err) {
    // The filter missed because count >= limit, so the upsert hit the unique (user, day) index.
    if (err?.code === 11000) return { ok: false, usage: usageJson(limit) };
    throw err;
  }
};

/** Give a reserved use back (the AI call failed). Resolves the new usage. */
export const refundAiUse = async (userId) => {
  const doc = await AiUsage.findOneAndUpdate(
    { user: userId, day: dayKey(), count: { $gt: 0 } },
    { $inc: { count: -1 } },
    { returnDocument: "after" }
  ).lean();
  return usageJson(doc?.count || 0);
};
