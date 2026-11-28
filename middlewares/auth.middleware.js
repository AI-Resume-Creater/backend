import jwt from "jsonwebtoken";
import { findUserById } from "../models/user.model.js";

/** Requires a valid `Authorization: Bearer <token>`; sets req.userId and req.user. */
export const verifyJWT = async (req, res, next) => {
  const header = req.header("Authorization") || "";
  const token = header.startsWith("Bearer ")
    ? header.slice(7)
    : req.cookies?.accessToken;

  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: "Please log in to continue" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await findUserById(decoded.id);
    if (!user) {
      return res.status(401).json({ success: false, message: "Account not found" });
    }
    req.user = user;
    req.userId = user.id;
    next();
  } catch {
    return res
      .status(401)
      .json({ success: false, message: "Session expired. Please log in again." });
  }
};
