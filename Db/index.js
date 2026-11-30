import dns from "node:dns";
import mongoose from "mongoose";
import { databaseName } from "../constant.js";

/**
 * mongodb+srv:// URIs need a DNS SRV lookup. Some routers/ISPs (common on Windows)
 * refuse SRV queries, so if the system resolver fails, retry with public DNS.
 * Override the fallback with DNS_SERVERS=8.8.8.8,1.1.1.1 in .env.
 */
const ensureSrvResolvable = async (uri) => {
  if (!uri.startsWith("mongodb+srv://")) return;
  const host = new URL(uri).hostname;
  try {
    await dns.promises.resolveSrv(`_mongodb._tcp.${host}`);
  } catch {
    const servers = (process.env.DNS_SERVERS || "1.1.1.1,8.8.8.8")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    dns.setServers(servers);
    // dns.setServers(["1.1.1.1", "8.8.8.8"]);
    console.log(
      `System DNS can't resolve MongoDB SRV record; using ${servers.join(", ")}`,
    );
  }
};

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
        "(e.g. a MongoDB Atlas mongodb+srv://... connection string).",
    );
  }
  const uri =
    process.env.MONGODB_URI || `mongodb://127.0.0.1:27017/${databaseName}`;

  await ensureSrvResolvable(uri);
  mongoose.set("strictQuery", true);
  if (process.env.DB_LOGGING === "true") mongoose.set("debug", true);

  const conn = await mongoose.connect(uri, {
    dbName: process.env.DB_NAME || undefined, // otherwise taken from the URI
    serverSelectionTimeoutMS: 10000,
  });

  // Register models and build their indexes (e.g. unique email) before serving.
  const { User, Resume, AiUsage } = await import("../models/index.js");
  await Promise.all([User.init(), Resume.init(), AiUsage.init()]);

  console.log(
    `MongoDB connected (${conn.connection.host}:${conn.connection.port}/${conn.connection.name})`,
  );
};

export default connectDb;
