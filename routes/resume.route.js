import { Router } from "express";
import {
  personal,
  summary,
  getResumeDetails,
  experiance,
  skills,
  projects,
  languages,
  education,
  uploadPhoto,
  removePhoto,
  appearance,
} from "../controlers/resume.controler.js";
import { upload } from "../middlewares/multer.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

// Every resume route needs a logged-in user.
router.use(verifyJWT);

router.post("/personal", upload.single("profile"), personal);
router.post("/summary", summary);
router.post("/experiance", experiance);
router.post("/education", education);
router.post("/skills", skills);
router.post("/projects", projects);
router.post("/languages", languages);
router.post("/photo", upload.single("profile"), uploadPhoto);
router.delete("/photo", removePhoto);
router.post("/appearance", appearance);

router.get("/get-personal", getResumeDetails);
router.get("/get-personal/:id", getResumeDetails);

export default router;
