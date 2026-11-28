import { Resume, SECTIONS } from "./index.js";

/**
 * Set fields on the user's resume, creating it if needed.
 * A single-document update is atomic in MongoDB, so no transaction is needed.
 */
const setOnResume = (userId, fields) =>
  Resume.updateOne(
    { user: userId },
    { $set: fields, $setOnInsert: { user: userId } },
    { upsert: true, runValidators: true }
  );

export const upsertPersonal = (userId, personal, profileImage) =>
  setOnResume(userId, { ...personal, ...(profileImage ? { profileImage } : {}) });

export const updateSummary = (userId, summary) => setOnResume(userId, { summary });

/** Replace every entry of a list section (experience, education, ...) atomically. */
export const replaceSection = (userId, sectionKey, items) => {
  if (!SECTIONS.includes(sectionKey)) throw new Error(`Unknown section "${sectionKey}"`);
  return setOnResume(userId, { [sectionKey]: items });
};

/** Update fields on the user's resume (creating it if needed). */
export const updateResumeFields = (userId, fields) => setOnResume(userId, fields);

/**
 * Full resume in the JSON shape the frontend expects,
 * or null if the user hasn't started one.
 */
export const getResumeByUser = async (userId) => {
  const r = await Resume.findOne({ user: userId }).lean();
  if (!r) return null;

  return {
    _id: r._id,
    user: r.user,
    profileImage: r.profileImage || "",
    appearance: {
      accentColor: r.accentColor || "",
      showPhoto: r.showPhoto !== false,
    },
    personal: {
      firstName: r.firstName || "",
      lastName: r.lastName || "",
      jobTitle: r.jobTitle || "",
      address: r.address || "",
      phone: r.phone || "",
      email: r.email || "",
    },
    summary: r.summary || "",
    ...Object.fromEntries(SECTIONS.map((key) => [key, r[key] || []])),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
};
