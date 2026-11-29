import axios from "axios";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { KD_CDN_STORAGE, KD_CDN_ACCESS, KD_CDN_LINK, APP_URL } = process.env;

const getDateTimeFileName = (originalName) => {
  const timestamp = Date.now() + "-" + Math.round(Math.random() * 1e9);
  const ext = path.extname(originalName);
  return `${timestamp}${ext}`;
};

export const uploadToBunny = async (filePath, originalFileName, folder = "category") => {
  const uniqueFileName = getDateTimeFileName(originalFileName);

  // If BunnyCDN environment variables are set, upload to BunnyCDN
  if (KD_CDN_STORAGE && KD_CDN_ACCESS && KD_CDN_LINK) {
    const uploadUrl = `${KD_CDN_STORAGE}${folder}/${uniqueFileName}`;
    let fileData;
    if (typeof filePath === "string") {
      if (filePath.startsWith("data:")) {
        const base64Data = filePath.replace(/^data:image\/\w+;base64,/, "");
        fileData = Buffer.from(base64Data, "base64");
      } else {
        fileData = fs.readFileSync(filePath);
      }
    } else {
      fileData = filePath;
    }

    try {
      await axios.put(uploadUrl, fileData, {
        headers: {
          AccessKey: KD_CDN_ACCESS,
          "Content-Type": "application/octet-stream",
        },
        timeout: 30000,
      });
      return {
        url: `${KD_CDN_LINK}${folder}/${uniqueFileName}`,
        fileName: uniqueFileName,
      };
    } catch (error) {
      console.error("BunnyCDN upload failed:", error.response?.status, error.response?.data);
      // Fallback to local storage on error
    }
  }

  // Fallback to local file storage: save directly to src/uploads/
  const uploadsDir = path.join(__dirname, "../uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const destinationPath = path.join(uploadsDir, uniqueFileName);
  let fileData;
  if (typeof filePath === "string") {
    if (filePath.startsWith("data:")) {
      const base64Data = filePath.replace(/^data:image\/\w+;base64,/, "");
      fileData = Buffer.from(base64Data, "base64");
      fs.writeFileSync(destinationPath, fileData);
    } else {
      fs.copyFileSync(filePath, destinationPath);
    }
  } else {
    fileData = filePath;
    fs.writeFileSync(destinationPath, fileData);
  }

  const publicUrl = `${APP_URL || "http://localhost:4000"}/uploads/${uniqueFileName}`;
  return {
    url: publicUrl,
    fileName: uniqueFileName,
  };
};

export const deletefromBunny = async (fileName, folder) => {
  if (KD_CDN_STORAGE && KD_CDN_ACCESS) {
    const deleteUrl = `${KD_CDN_STORAGE}${folder}/${fileName}`;
    try {
      await axios.delete(deleteUrl, {
        headers: {
          AccessKey: KD_CDN_ACCESS,
          "Content-Type": "application/octet-stream",
        },
      });
      return { success: true };
    } catch (error) {
      console.error("❌ Bunny delete failed:", error.response?.status, error.response?.data);
    }
  }

  // Local fallback deletion
  const uploadsDir = path.join(__dirname, "../uploads");
  const localPath = path.join(uploadsDir, fileName);
  if (fs.existsSync(localPath)) {
    try {
      fs.unlinkSync(localPath);
      return { success: true };
    } catch (error) {
      console.error("❌ Local file delete failed:", error.message);
    }
  }

  return { success: true };
};
