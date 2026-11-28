import { DataTypes } from "sequelize";
import { sequelize } from "../Db/index.js";

const { BOOLEAN, INTEGER, STRING, TEXT, TINYINT } = DataTypes;

const rating = {
  type: TINYINT,
  allowNull: false,
  defaultValue: 0,
  validate: { min: 0, max: 5 },
};

// sortOrder keeps list entries in the order the user entered them.
const sortOrder = { type: INTEGER, allowNull: false, defaultValue: 0 };

export const User = sequelize.define("User", {
  name: { type: STRING(120), allowNull: false },
  email: { type: STRING(255), allowNull: false, unique: true },
  passwordHash: { type: STRING(255), allowNull: false },
  profile: { type: STRING(500) },
});

// One resume per user; personal details + summary live on this row.
export const Resume = sequelize.define("Resume", {
  userId: { type: INTEGER, allowNull: false, unique: true },
  profileImage: { type: STRING(500) },
  firstName: STRING(100),
  lastName: STRING(100),
  jobTitle: STRING(150),
  address: STRING(255),
  phone: STRING(40),
  email: STRING(255),
  summary: TEXT,
  // Look of the generated CV
  accentColor: STRING(9), // "#rrggbb"; null = the template's own colour
  showPhoto: { type: BOOLEAN, allowNull: false, defaultValue: true },
});

/**
 * Columns added after the first release. sequelize.sync() only creates missing
 * tables, so add these to existing databases by hand (idempotent).
 */
export const LATE_COLUMNS = [
  [Resume, "accentColor", { type: STRING(9), allowNull: true }],
  [Resume, "showPhoto", { type: BOOLEAN, allowNull: false, defaultValue: true }],
];

export const Experience = sequelize.define(
  "Experience",
  {
    sortOrder,
    company: { type: STRING(200), allowNull: false },
    position: STRING(200),
    location: STRING(200),
    startDate: STRING(50),
    endDate: STRING(50),
    description: TEXT,
  },
  { tableName: "resume_experiences", timestamps: false }
);

export const Education = sequelize.define(
  "Education",
  {
    sortOrder,
    university: { type: STRING(255), allowNull: false },
    degree: STRING(150),
    fieldOfStudy: STRING(150),
    start: STRING(50),
    end: STRING(50),
    grade: STRING(50),
    description: TEXT,
  },
  { tableName: "resume_education", timestamps: false }
);

export const Skill = sequelize.define(
  "Skill",
  { sortOrder, name: { type: STRING(100), allowNull: false }, rating },
  { tableName: "resume_skills", timestamps: false }
);

export const Project = sequelize.define(
  "Project",
  {
    sortOrder,
    name: { type: STRING(200), allowNull: false },
    title: STRING(200),
    link: STRING(500),
    description: TEXT,
  },
  { tableName: "resume_projects", timestamps: false }
);

export const Language = sequelize.define(
  "Language",
  { sortOrder, name: { type: STRING(100), allowNull: false }, level: rating },
  { tableName: "resume_languages", timestamps: false }
);

User.hasOne(Resume, { foreignKey: "userId", onDelete: "CASCADE" });
Resume.belongsTo(User, { foreignKey: "userId" });

// API section name -> model (used by the resume model helpers)
export const SECTION_MODELS = {
  experience: Experience,
  education: Education,
  skills: Skill,
  projects: Project,
  languages: Language,
};

for (const model of Object.values(SECTION_MODELS)) {
  Resume.hasMany(model, { foreignKey: "resumeId", onDelete: "CASCADE" });
  model.belongsTo(Resume, { foreignKey: "resumeId" });
}
