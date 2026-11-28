import { badRequest, successResponse } from "../utils/responseHandler.js";
import generateToken from "../middlewares/generateToken.js";
import {
  createUser,
  findUserByEmail,
  isDuplicateKeyError,
  isPasswordCorrect,
  toUserJson,
} from "../models/user.model.js";

const isNonEmpty = (v) => typeof v === "string" && v.trim() !== "";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const register = async (req, res) => {
  const { name, email, password } = req.body || {};

  if (![name, email, password].every(isNonEmpty)) {
    return badRequest(res, "Name, email and password are required");
  }
  if (!EMAIL_RE.test(email.trim())) return badRequest(res, "Enter a valid email");
  if (password.length < 6) {
    return badRequest(res, "Password must be at least 6 characters");
  }

  if (await findUserByEmail(email.trim())) {
    return badRequest(res, "An account with this email already exists");
  }

  try {
    const user = await createUser({
      name: name.trim(),
      email: email.trim(),
      password,
    });
    return successResponse(res, toUserJson(user), "User registered successfully", 201);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      // race with another signup using the same email
      return badRequest(res, "An account with this email already exists");
    }
    throw error;
  }
};

const login = async (req, res) => {
  const { email, password } = req.body || {};
  if (!isNonEmpty(email) || !isNonEmpty(password)) {
    return badRequest(res, "Email and password are required");
  }

  const user = await findUserByEmail(email.trim());
  if (!user || !(await isPasswordCorrect(password, user.passwordHash))) {
    return badRequest(res, "Invalid email or password");
  }

  return successResponse(
    res,
    {
      token: generateToken(user.id),
      username: user.name,
      userID: user.id,
    },
    "Login successful"
  );
};

export { register, login };
