import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import multer from 'multer';
import dotenv from 'dotenv';

dotenv.config();

// 1. Healify Cloudinary Configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// 2. Storage Strategy for Healify Assets
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    // Determine folder based on the route or file type if needed
    // Defaulting to 'healify_profiles' for user/staff identity
    return {
      folder: 'healify_clinical_assets', 
      allowed_formats: ['jpg', 'png', 'jpeg', 'webp'],
      public_id: `profile-${Date.now()}-${Math.round(Math.random() * 1e4)}`,
      
      // 🚀 Clinical Optimization: 
      // Automatically crops to square, focuses on the face, and optimizes quality
      transformation: [
        { width: 600, height: 600, crop: 'fill', gravity: 'face', quality: 'auto' }
      ],
    };
  },
});

// 3. Multer Middleware Configuration
// Use this in your routes as: upload.single('avatar')
export const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB Limit to keep Healify Cloud lean
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only medical image files are allowed!'));
    }
  }
});

export { cloudinary };