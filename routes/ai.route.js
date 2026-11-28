import { Router } from "express";
import multer from "multer";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { aiRateLimit } from "../middlewares/aiRateLimit.middleware.js";
import {
  analyseData,
  analysePdf,
  experience,
  fix,
  project,
  summary,
} from "../controlers/ai.controler.js";

// CVs are read straight from memory and forwarded to Gemini; nothing touches disk.
const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) =>
    file.mimetype === "application/pdf"
      ? cb(null, true)
      : cb(new Error("Only PDF uploads are allowed")),
});

const router = Router();

router.use(verifyJWT, aiRateLimit);

router.post("/summary", summary);
router.post("/experience", experience);
router.post("/project", project);
router.post("/cv/analyse-pdf", pdfUpload.single("cv"), analysePdf);
router.post("/cv/analyse", analyseData);
router.post("/cv/fix", fix);

export default router;
