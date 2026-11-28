import { sequelize } from "../Db/index.js";
import { Resume, SECTION_MODELS } from "./index.js";

/** Returns the user's resume row, creating an empty one if needed. */
const ensureResume = async (userId, transaction) => {
  const [resume] = await Resume.findOrCreate({
    where: { userId },
    defaults: { userId },
    transaction,
  });
  return resume;
};

export const upsertPersonal = (userId, personal, profileImage) =>
  sequelize.transaction(async (transaction) => {
    const resume = await ensureResume(userId, transaction);
    await resume.update(
      { ...personal, ...(profileImage ? { profileImage } : {}) },
      { transaction }
    );
  });

export const updateSummary = (userId, summary) =>
  sequelize.transaction(async (transaction) => {
    const resume = await ensureResume(userId, transaction);
    await resume.update({ summary }, { transaction });
  });

/** Replace every row of a list section (experience, education, ...) atomically. */
export const replaceSection = (userId, sectionKey, items) => {
  const Model = SECTION_MODELS[sectionKey];
  return sequelize.transaction(async (transaction) => {
    const resume = await ensureResume(userId, transaction);
    await Model.destroy({ where: { resumeId: resume.id }, transaction });
    if (items.length) {
      await Model.bulkCreate(
        items.map((item, i) => ({ ...item, resumeId: resume.id, sortOrder: i })),
        { transaction, validate: true }
      );
    }
  });
};

/** Update fields on the user's resume row (creating it if needed). */
export const updateResumeFields = (userId, fields) =>
  sequelize.transaction(async (transaction) => {
    const resume = await ensureResume(userId, transaction);
    await resume.update(fields, { transaction });
  });

const toItem = (row) => {
  // eslint-disable-next-line no-unused-vars
  const { id, resumeId, sortOrder, ...rest } = row.get({ plain: true });
  return { _id: id, ...rest };
};

/**
 * Full resume in the JSON shape the frontend expects,
 * or null if the user hasn't started one.
 */
export const getResumeByUser = async (userId) => {
  const r = await Resume.findOne({ where: { userId } });
  if (!r) return null;

  const sections = await Promise.all(
    Object.entries(SECTION_MODELS).map(async ([key, Model]) => {
      const rows = await Model.findAll({
        where: { resumeId: r.id },
        order: [
          ["sortOrder", "ASC"],
          ["id", "ASC"],
        ],
      });
      return [key, rows.map(toItem)];
    })
  );

  return {
    _id: r.id,
    user: r.userId,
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
    ...Object.fromEntries(sections),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
};
