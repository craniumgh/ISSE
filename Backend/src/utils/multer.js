import multer from 'multer';
import path from 'path';
import fs from 'fs';

import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    // Documents
    'application/pdf',
    'image/gif',
    // Video
    'video/mp4',
    'video/mpeg',
    'video/quicktime'
];

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, '../uploads/'));
    },
    filename: function (req, file, cb) {
        // HIGH-11 fix: Sanitize filename to prevent directory traversal & injection
        // But preserve valid image extensions including HEIC/HEIF
        const originalExt = path.extname(file.originalname).toLowerCase();
        const validExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.gif'];

        let ext = originalExt;
        if (!validExtensions.includes(ext)) {
            // If extension is not recognized, try to detect from MIME type
            const mimeToExt = {
                'image/jpeg': '.jpg',
                'image/jpg': '.jpg',
                'image/png': '.png',
                'image/webp': '.webp',
                'image/heic': '.heic',
                'image/heif': '.heif',
                'image/gif': '.gif'
            };
            ext = mimeToExt[file.mimetype] || '.jpg'; // Default to .jpg if unknown
        }

        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 8);
        const filename = `${timestamp}-${random}${ext}`;

        console.log(`[MULTER] Processing file: ${file.originalname} -> ${filename} (MIME: ${file.mimetype})`);
        cb(null, filename);
    },
});

const upload = multer({
    storage: storage,
    // HIGH-11 fix: Validate MIME type before accepting file
    fileFilter: (req, file, cb) => {
        if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error(`File type '${file.mimetype}' is not allowed. Only images, PDFs, and videos are accepted.`), false);
        }
    },
    limits: {
        fileSize: 500 * 1024 * 1024, // 500MB max for videos
    }
});

export const uploadMenuItemImage = upload.single('image_url');
export const uploadFile = upload.fields([{ name: 'files', maxCount: 10 }]);
export const uploadAadharImage = upload.single('file');
export const uploadImage = upload.fields([{ name: 'logo_url', maxCount: 1 }]);
export const uploadDocument = upload.single('file');
export const uploadMultipleImages = upload.any();
export const uploadMultipleFiles = upload.any();
export const uploadPhotos = upload.array('photos', 12);

// Enhanced upload middleware with file validation
export const uploadPhotosWithValidation = (req, res, next) => {
    upload.array('photos', 12)(req, res, (err) => {
        if (err) {
            console.error('[UPLOAD ERROR]', err);
            return next(err);
        }

        // Validate uploaded files exist on disk
        if (req.files && req.files.length > 0) {
            const missingFiles = [];
            req.files.forEach((file, index) => {
                if (!fs.existsSync(file.path)) {
                    missingFiles.push(index);
                    console.error(`[UPLOAD ERROR] File ${index} not found at path: ${file.path}`);
                }
            });

            if (missingFiles.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: `Some files were not saved properly: files at positions ${missingFiles.join(', ')}`
                });
            }
        }

        next();
    });
};

// Helper function to create fields middleware
export const createFieldsUpload = (fields) => upload.fields(fields);

export default upload;

