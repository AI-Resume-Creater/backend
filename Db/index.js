import mongoose from "mongoose";
import { databaseName } from "../constant.js";

/*
 * MongoDB connection via Mongoose. Configure in .env:
 *   MONGODB_URI=mongodb://127.0.0.1:27017/resume_builder
 *   (or a MongoDB Atlas URI: mongodb+srv://user:pass@cluster.xxxxx.mongodb.net/resume_builder)
 * If the URI has no database name, DB_NAME (default "resume_builder") is used.
 */
const connectDb = async () => {
  // Hosts like Render have no local MongoDB, so require an explicit URI there.
  const isHosted = process.env.RENDER || process.env.NODE_ENV === "production";
  if (!process.env.MONGODB_URI && isHosted) {
    throw new Error(
      "MONGODB_URI is not set. Add it in your host's environment variables " +
        "(e.g. a MongoDB Atlas mongodb+srv://... connection string)."
    );
  }
  const uri = process.env.MONGODB_URI || `mongodb://127.0.0.1:27017/${databaseName}`;

  mongoose.set("strictQuery", true);
  if (process.env.DB_LOGGING === "true") mongoose.set("debug", true);

  const conn = await mongoose.connect(uri, {
    dbName: process.env.DB_NAME || undefined, // otherwise taken from the URI
    serverSelectionTimeoutMS: 10000,
  });

  // Register models and build their indexes (e.g. unique email) before serving.
  const { User, Resume } = await import("../models/index.js");
  await Promise.all([User.init(), Resume.init()]);

  console.log(
    `MongoDB connected (${conn.connection.host}:${conn.connection.port}/${conn.connection.name})`
  );
};

export default connectDb;
