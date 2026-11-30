import { Router } from "express";
import multer from "multer";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  analyseData,
  analysePdf,
  experience,
  fix,
  keywords,
  project,
  summary,
  usage,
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

// Each generation uses one of the user's daily AI requests (see services/ai/quota.js).
router.use(verifyJWT);

router.get("/usage", usage);

router.post("/summary", summary);
router.post("/keywords", keywords);
router.post("/experience", experience);
router.post("/project", project);
router.post("/cv/analyse-pdf", pdfUpload.single("cv"), analysePdf);
router.post("/cv/analyse", analyseData);
router.post("/cv/fix", fix);

export default router;
