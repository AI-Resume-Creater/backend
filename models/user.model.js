import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { User } from "./index.js";

const normalizeEmail = (email) => String(email).trim().toLowerCase();

export const findUserByEmail = (email) => User.findOne({ email: normalizeEmail(email) });

/** Returns null (not a CastError) for ids that aren't valid ObjectIds, e.g. old SQL tokens. */
export const findUserById = (id) =>
  mongoose.isValidObjectId(id) ? User.findById(id).select("-passwordHash") : null;

/** Creates a user with a hashed password. */
export const createUser = async ({ name, email, password, profile = null }) =>
  User.create({
    name,
    email: normalizeEmail(email),
    passwordHash: await bcrypt.hash(password, 10),
    profile,
  });

export const isPasswordCorrect = (password, passwordHash) =>
  bcrypt.compare(password, passwordHash);

/** MongoDB duplicate-key error (e.g. two signups racing on the same email). */
export const isDuplicateKeyError = (err) => err?.code === 11000;

/** Shape returned to the client (keeps `_id` for older frontend code). */
export const toUserJson = (u) =>
  u && {
    _id: u.id,
    id: u.id,
    name: u.name,
    email: u.email,
    profile: u.profile,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
