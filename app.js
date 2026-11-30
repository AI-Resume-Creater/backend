import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import multer from "multer";
import user from "./routes/user.route.js";
import resume from "./routes/resume.route.js";
import ai from "./routes/ai.route.js";

const app = express();

// Frontends that may call this API. Extra ones can be added with
// CORS_ORIGIN=https://a.com,https://b.com (or "*" for any) in the environment.
const DEFAULT_ORIGINS = ["http://localhost:5173", "https://frontend-7tcf.vercel.app"];

/** "https://site.com/login/" or '"https://site.com"' → "https://site.com" (origins have no path). */
const toOrigin = (value) => {
  const v = value.trim().replace(/^["']|["']$/g, "");
  if (v === "*") return v;
  try {
    return new URL(v).origin;
  } catch {
    return v.replace(/\/+$/, "");
  }
};

const allowedOrigins = [
  ...new Set(
    [...DEFAULT_ORIGINS, ...(process.env.CORS_ORIGIN || "").split(",")]
      .filter((o) => o.trim())
      .map(toOrigin)
  ),
];

app.use(
  cors({
    // "*" means "reflect any origin" (needed because credentials are enabled)
    origin: allowedOrigins.includes("*") ? true : allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  }),
);

// Rich-text descriptions can be larger than the old 16kb limit.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(express.static("public"));
app.use(cookieParser());

app.get("/", (req, res) =>
  res.json({
    success: true,
    message: "Resume Builder API is running",
    api: "/api/v1",
  }),
);
app.get("/api/v1/health", (req, res) =>
  res.json({ success: true, status: "ok" }),
);
app.use("/api/v1/user", user);
app.use("/api/v1/resume", resume);
app.use("/api/v1/ai", ai);

app.use((req, res) =>
  res.status(404).json({ success: false, message: "Route not found" }),
);

// Central error handler (Express 5 forwards rejected promises here).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (
    err instanceof multer.MulterError ||
    /^Only (image|PDF) uploads are allowed$/.test(err.message)
  ) {
    return res.status(400).json({ success: false, message: err.message });
  }
  if (err.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ success: false, message: "Invalid JSON body" });
  }
  if (err.type === "entity.too.large") {
    return res
      .status(413)
      .json({ success: false, message: "Request is too large" });
  }
  console.error(err);
  res
    .status(500)
    .json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
});

export { app };
