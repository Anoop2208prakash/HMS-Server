import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

/**
 * 👤 HEALIFY USER GATEWAY
 * Logic for managing individual user profiles, clinical identities, and cloud assets.
 */
export const userController = {
  /**
   * GET /api/users/me
   * Returns the current logged-in user's clinical profile
   */
  getMe: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.id; 

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatar: true,
          phone: true,
          address: true,
          bio: true,
          createdAt: true
        }
      });

      if (!user) return res.status(404).json({ message: "Clinical identity not found." });

      res.status(200).json(user);
    } catch (error: any) {
      console.error("❌ HEALIFY_GET_ME_ERROR:", error.message);
      res.status(500).json({ message: "Failed to load profile data." });
    }
  },

  /**
   * PUT /api/users/me
   * Updates the logged-in user's textual details
   */
  updateMe: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.id;
      const { name, phone, address, bio } = req.body;

      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: { name, phone, address, bio },
        select: {
          name: true,
          email: true,
          phone: true,
          address: true,
          bio: true,
          avatar: true
        }
      });

      res.status(200).json({ 
        message: "Profile synchronized with Healify gateway.", 
        user: updatedUser 
      });
    } catch (error: any) {
      console.error("❌ HEALIFY_UPDATE_ME_ERROR:", error.message);
      res.status(500).json({ message: "Failed to update profile." });
    }
  },

  /**
   * POST /api/users/upload-avatar
   * Handles the Cloudinary upload of a profile picture
   */
  uploadAvatar: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.id;

      // 🚀 Multer-Storage-Cloudinary attaches the secure URL to req.file.path
      if (!req.file) {
        return res.status(400).json({ message: "No clinical asset (image) provided." });
      }

      // We extract the secure URL directly from the Cloudinary response
      const avatarUrl = req.file.path; 

      // Update the user record in the database with the remote URL
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: { avatar: avatarUrl },
        select: { avatar: true }
      });

      res.status(200).json({ 
        message: "Identity image synchronized with Healify Cloud.", 
        avatar: updatedUser.avatar 
      });
    } catch (error: any) {
      console.error("❌ HEALIFY_AVATAR_SYNC_ERROR:", error.message);
      res.status(500).json({ message: "Failed to process cloud image sync." });
    }
  }
};