import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import convert from 'heic-convert';

/**
 * Optimized Image Compressor & Format Converter
 * Uses heic-convert (WASM) as a fallback for servers without native HEIF support.
 */
export const compressImage = async (filePath, options = {}) => {
  const ext = path.extname(filePath).toLowerCase();
  const isHeic = ext === '.heic' || ext === '.heif';
  
  // Define output path. If HEIC, we change extension to .jpg
  const dir = path.dirname(filePath);
  const originalName = path.basename(filePath, ext);
  const outputPath = isHeic ? path.join(dir, `${originalName}.jpg`) : filePath + '_tmp';

  try {
    let inputSource = filePath;

    // Guru Fallback: If HEIC, convert to JPEG buffer first using WASM
    if (isHeic) {
      console.log(`[COMPRESSOR] Converting HEIC via WASM fallback: ${filePath}`);
      const inputBuffer = fs.readFileSync(filePath);
      const outputBuffer = await convert({
        buffer: inputBuffer,
        format: 'JPEG',
        quality: 1
      });
      inputSource = outputBuffer;
    }

    let pipeline = sharp(inputSource);

    // Auto-rotate based on EXIF data (critical for mobile uploads)
    pipeline = pipeline.rotate();

    // Resize if constraints are provided
    if (options.maxWidth || options.maxHeight) {
      pipeline = pipeline.resize(options.maxWidth, options.maxHeight, {
        fit: 'inside',
        withoutEnlargement: true
      });
    }

    // Final compression
    await pipeline
      .jpeg({ 
        quality: options.quality || 80,
        progressive: true,
        mozjpeg: true 
      })
      .toFile(isHeic ? outputPath : filePath + '_compressed');

    if (isHeic) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return { success: true, path: outputPath, filename: `${originalName}.jpg`, wasConverted: true };
    } else {
      fs.renameSync(filePath + '_compressed', filePath);
      return { success: true, path: filePath, filename: path.basename(filePath), wasConverted: false };
    }
  } catch (err) {
    console.error(`❌ Image processing failed for ${filePath}:`, err.message);
    if (!isHeic && fs.existsSync(filePath + '_compressed')) fs.unlinkSync(filePath + '_compressed');
    throw err;
  }
};
