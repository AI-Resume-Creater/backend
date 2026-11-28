import { Router } from "express";
import { register, login } from "../controlers/user.controler.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);

export default router;
