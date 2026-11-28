import bcrypt from "bcryptjs";
import { User } from "./index.js";

const normalizeEmail = (email) => String(email).trim().toLowerCase();

export const findUserByEmail = (email) =>
  User.findOne({ where: { email: normalizeEmail(email) } });

export const findUserById = (id) =>
  User.findByPk(id, { attributes: { exclude: ["passwordHash"] } });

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
