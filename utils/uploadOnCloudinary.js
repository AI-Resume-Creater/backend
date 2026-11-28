import fs from "fs";
import { v2 as cloudinary } from "cloudinary";

const removeFile = (p) => fs.promises.unlink(p).catch(() => {});

/** Uploads a local file to Cloudinary and deletes it locally. Returns the URL or null. */
const uploadOnCloudinary = async (localFilePath) => {
  if (!localFilePath) return null;

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    console.warn("Cloudinary is not configured; skipping image upload.");
    await removeFile(localFilePath);
    return null;
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
  });

  try {
    const result = await cloudinary.uploader.upload(localFilePath, {
      resource_type: "image",
    });
    return result.secure_url || result.url;
  } catch (error) {
    console.error("Cloudinary upload failed:", error.message);
    return null;
  } finally {
    await removeFile(localFilePath);
  }
};

export default uploadOnCloudinary;
