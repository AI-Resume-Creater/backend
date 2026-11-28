import { badRequest, successResponse } from "../utils/responseHandler.js";
import uploadOnCloudinary from "../utils/uploadOnCloudinary.js";
import {
  getResumeByUser,
  replaceSection,
  updateResumeFields,
  updateSummary,
  upsertPersonal,
} from "../models/resume.model.js";

const isNonEmpty = (v) => typeof v === "string" && v.trim() !== "";
const str = (v) => (v === undefined || v === null ? null : String(v));
const toRating = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 5 ? n : null;
};

/** Saves a section, then responds with the full updated resume. */
const respondWithResume = async (res, userId, message) =>
  successResponse(res, await getResumeByUser(userId), message, 200);

const personal = async (req, res) => {
  const fields = ["firstName", "lastName", "jobTitle", "address", "phone", "email"];
  const body = req.body || {};

  if (!fields.every((f) => isNonEmpty(body[f]))) {
    return badRequest(res, "All personal details are required");
  }

  const profileImage = req.file?.path ? await uploadOnCloudinary(req.file.path) : null;

  await upsertPersonal(
    req.userId,
    Object.fromEntries(fields.map((f) => [f, body[f].trim()])),
    profileImage
  );
  return respondWithResume(res, req.userId, "Personal details saved");
};

const summary = async (req, res) => {
  const { summary } = req.body || {};
  if (!isNonEmpty(summary)) return badRequest(res, "Summary is required");
  await updateSummary(req.userId, summary.trim());
  return respondWithResume(res, req.userId, "Summary saved");
};

/**
 * Builds a handler for a list section.
 * `bodyKey` is the request field, `validate` returns an error message or null,
 * `clean` maps an incoming item to the stored shape.
 */
const sectionHandler = ({ section, bodyKey, label, validate, clean }) =>
  async (req, res) => {
    const items = req.body?.[bodyKey];
    if (!Array.isArray(items)) return badRequest(res, `${label} must be a list`);

    for (const [i, item] of items.entries()) {
      const error = validate(item || {});
      if (error) return badRequest(res, `${label} #${i + 1}: ${error}`);
    }

    await replaceSection(req.userId, section, items.map(clean));
    return respondWithResume(res, req.userId, `${label} saved`);
  };

const experiance = sectionHandler({
  section: "experience",
  bodyKey: "experiences",
  label: "Experience",
  validate: (e) => (isNonEmpty(e.company) ? null : "company is required"),
  clean: (e) => ({
    company: e.company.trim(),
    position: str(e.position),
    location: str(e.location),
    startDate: str(e.startDate),
    endDate: e.isCurrent ? "Present" : str(e.endDate),
    description: str(e.description),
  }),
});

const education = sectionHandler({
  section: "education",
  bodyKey: "education",
  label: "Education",
  validate: (e) => (isNonEmpty(e.university) ? null : "institution is required"),
  clean: (e) => ({
    university: e.university.trim(),
    degree: str(e.degree),
    fieldOfStudy: str(e.fieldOfStudy),
    start: str(e.start),
    end: e.isCurrent ? "Present" : str(e.end),
    grade: str(e.grade),
    description: str(e.description),
  }),
});

const skills = sectionHandler({
  section: "skills",
  bodyKey: "skills",
  label: "Skill",
  validate: (s) =>
    !isNonEmpty(s.name)
      ? "name is required"
      : toRating(s.rating ?? 0) === null
        ? "rating must be a whole number from 0 to 5"
        : null,
  clean: (s) => ({ name: s.name.trim(), rating: toRating(s.rating ?? 0) }),
});

const projects = sectionHandler({
  section: "projects",
  bodyKey: "projects",
  label: "Project",
  validate: (p) => (isNonEmpty(p.name) ? null : "name is required"),
  clean: (p) => ({
    name: p.name.trim(),
    title: str(p.title),
    link: str(p.link),
    description: str(p.description),
  }),
});

const languages = sectionHandler({
  section: "languages",
  bodyKey: "languages",
  label: "Language",
  validate: (l) =>
    !isNonEmpty(l.name)
      ? "name is required"
      : toRating(l.level ?? 0) === null
        ? "level must be a whole number from 0 to 5"
        : null,
  clean: (l) => ({ name: l.name.trim(), level: toRating(l.level ?? 0) }),
});

/** POST multipart field "profile": upload a new profile photo. */
const uploadPhoto = async (req, res) => {
  if (!req.file?.path) return badRequest(res, "Choose an image to upload");
  const profileImage = await uploadOnCloudinary(req.file.path);
  if (!profileImage) {
    return res
      .status(502)
      .json({ success: false, message: "Couldn't store the photo. Please try again." });
  }
  await updateResumeFields(req.userId, { profileImage, showPhoto: true });
  return respondWithResume(res, req.userId, "Photo uploaded");
};

/** DELETE: remove the profile photo. */
const removePhoto = async (req, res) => {
  await updateResumeFields(req.userId, { profileImage: null });
  return respondWithResume(res, req.userId, "Photo removed");
};

const HEX = /^#[0-9a-f]{6}$/i;

/** POST { accentColor?: "#rrggbb" | "", showPhoto?: boolean } */
const appearance = async (req, res) => {
  const { accentColor, showPhoto } = req.body || {};
  const fields = {};
  if (accentColor !== undefined) {
    if (accentColor && !HEX.test(accentColor)) {
      return badRequest(res, "accentColor must look like #1a2b3c");
    }
    fields.accentColor = accentColor ? accentColor.toLowerCase() : null;
  }
  if (showPhoto !== undefined) {
    if (typeof showPhoto !== "boolean") return badRequest(res, "showPhoto must be true or false");
    fields.showPhoto = showPhoto;
  }
  if (!Object.keys(fields).length) return badRequest(res, "Nothing to update");
  await updateResumeFields(req.userId, fields);
  return respondWithResume(res, req.userId, "Appearance saved");
};

const getResumeDetails = async (req, res) => {
  // Only your own resume; the :id in the URL is kept for compatibility.
  if (req.params.id && String(req.params.id) !== String(req.userId)) {
    return res.status(403).json({ success: false, message: "Not allowed" });
  }
  return successResponse(res, await getResumeByUser(req.userId), "Data fetched");
};

export {
  personal,
  uploadPhoto,
  removePhoto,
  appearance,
  getResumeDetails,
  summary,
  experiance,
  skills,
  projects,
  languages,
  education,
};
