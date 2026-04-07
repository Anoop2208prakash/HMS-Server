import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

/**
 * 🔍 ANOOP INDUSTRY GLOBAL SEARCH GATEWAY
 * Cross-model searching for Patients, Doctors, and Staff.
 */
export const searchController = {
  globalSearch: async (req: Request, res: Response) => {
    try {
      const { q } = req.query;

      // Validate query input
      if (!q || typeof q !== 'string' || q.trim().length < 2) {
        return res.status(200).json([]);
      }

      const searchTerm = q.trim();

      // Execute broad search across User identity and related profiles
      const users = await prisma.user.findMany({
        where: {
          OR: [
            { name: { contains: searchTerm, mode: 'insensitive' } },
            { email: { contains: searchTerm, mode: 'insensitive' } },
            { phone: { contains: searchTerm, mode: 'insensitive' } },
            // Also search by Doctor's specialization if applicable
            { 
              doctorProfile: { 
                specialization: { contains: searchTerm, mode: 'insensitive' } 
              } 
            }
          ],
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatar: true,
          phone: true,
          patientProfile: { select: { id: true } },
          doctorProfile: { select: { id: true, specialization: true } },
        },
        take: 10, // Optimized for dropdown performance
      });

      /**
       * 🛠️ DATA FLATTENING
       * We transform the nested Prisma response into a clean object 
       * for the frontend "Live Results" dropdown.
       */
      const formattedResults = users.map(user => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        phone: user.phone,
        // Helper IDs for direct navigation
        profileId: user.role === 'PATIENT' ? user.patientProfile?.id : 
                   user.role === 'DOCTOR' ? user.doctorProfile?.id : null,
        meta: user.doctorProfile?.specialization || user.role.toLowerCase()
      }));

      res.status(200).json(formattedResults);
    } catch (error: any) {
      console.error("❌ [GLOBAL_SEARCH_ERROR]:", error.message);
      res.status(500).json({ message: "Search synchronization failed." });
    }
  }
};