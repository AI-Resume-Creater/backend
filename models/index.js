import mongoose from "mongoose";

const { Schema, model } = mongoose;

const rating = { type: Number, default: 0, min: 0, max: 5, validate: Number.isInteger };
const text = (maxlength) => ({ type: String, default: null, maxlength });

const userSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 120, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 255,
    },
    passwordHash: { type: String, required: true },
    profile: text(500),
  },
  { timestamps: true }
);

// Resume list sections are embedded arrays; array order = the order the user entered them.
const experienceSchema = new Schema({
  company: { type: String, required: true, maxlength: 200 },
  position: text(200),
  location: text(200),
  startDate: text(50),
  endDate: text(50),
  description: String,
});

const educationSchema = new Schema({
  university: { type: String, required: true, maxlength: 255 },
  degree: text(150),
  fieldOfStudy: text(150),
  start: text(50),
  end: text(50),
  grade: text(50),
  description: String,
});

const skillSchema = new Schema({
  name: { type: String, required: true, maxlength: 100 },
  rating,
});

const projectSchema = new Schema({
  name: { type: String, required: true, maxlength: 200 },
  title: text(200),
  link: text(500),
  description: String,
});

const languageSchema = new Schema({
  name: { type: String, required: true, maxlength: 100 },
  level: rating,
});

// One resume per user; personal details + summary live on this document.
const resumeSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    profileImage: text(500),
    firstName: text(100),
    lastName: text(100),
    jobTitle: text(150),
    address: text(255),
    phone: text(40),
    email: text(255),
    summary: String,
    // Look of the generated CV
    accentColor: text(9), // "#rrggbb"; null = the template's own colour
    showPhoto: { type: Boolean, default: true },

    experience: [experienceSchema],
    education: [educationSchema],
    skills: [skillSchema],
    projects: [projectSchema],
    languages: [languageSchema],
  },
  { timestamps: true }
);

// AI generations used per user per day (see services/ai/quota.js).
const aiUsageSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  day: { type: String, required: true }, // "YYYY-MM-DD" in the quota time zone
  count: { type: Number, default: 0, min: 0 },
  expireAt: { type: Date, expires: 0 }, // TTL: MongoDB removes old days automatically
});
aiUsageSchema.index({ user: 1, day: 1 }, { unique: true });

export const User = model("User", userSchema);
export const Resume = model("Resume", resumeSchema);
export const AiUsage = model("AiUsage", aiUsageSchema);

// API section names (match the array fields on Resume)
export const SECTIONS = ["experience", "education", "skills", "projects", "languages"];
