import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import multer from 'multer';
import dotenv from 'dotenv';

dotenv.config();

// 1. Healify Cloudinary Configuration
// Ensure these variables are in your .env file
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// 2. Cloudinary Storage Strategy
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req: any, file: Express.Multer.File) => {
    // Extract User ID for clinical traceability
    const userId = req.user?.id || 'anonymous';
    const uniqueSuffix = Math.round(Math.random() * 1e6);

    return {
      folder: 'healify_clinical_assets/avatars', // Organized folder structure
      allowed_formats: ['jpg', 'png', 'jpeg', 'webp'],
      public_id: `avatar-${userId}-${uniqueSuffix}`,
      
      // 🚀 Clinical Optimization: 
      // Automatically resizes to 600x600, crops to face, and optimizes for web
      transformation: [
        { width: 600, height: 600, crop: 'fill', gravity: 'face', quality: 'auto' }
      ],
    };
  },
});

// 3. Multer Middleware
export const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // Increased to 5MB standard for high-quality clinical photos
  },
  fileFilter: (req, file, cb) => {
    // Robust MIME type check
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Healify Cloud only accepts image files (JPG, PNG, WebP).') as any);
    }
  }
});

export { cloudinary };