import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

/**
 * 🩺 CLINICAL DIRECTORY
 * @desc    Fetch all physicians with safety checks for non-nullable timestamps
 * @route   GET /api/doctors
 */
export const getAllDoctors = async (req: Request, res: Response) => {
  try {
    const { department } = req.query;

    const doctors = await prisma.user.findMany({
      where: { 
        role: 'DOCTOR',
        ...(department && {
          doctorProfile: { department: String(department) }
        })
      },
      include: { 
        doctorProfile: { include: { schedules: true } } 
      },
      // 🚀 RESILIENCE: Sorting handles optional timestamps gracefully
      orderBy: { 
        createdAt: 'desc' 
      }
    });
    
    return res.status(200).json(doctors);
  } catch (error: any) {
    console.error("❌ DIRECTORY_SYNC_ERROR:", error.message);
    
    // Check if the error is related to the non-nullable DateTime issue
    if (error.message.includes('createdAt')) {
      return res.status(500).json({ 
        message: "Database Consistency Error: Some records have missing timestamps. Please run the repair script." 
      });
    }

    return res.status(500).json({ message: "Failed to synchronize medical directory." });
  }
};

/**
 * 🚀 SMART CLINICAL RESOLVER
 * @desc    Resolves "Physician not found" by checking User ID vs Profile ID
 * @route   GET /api/doctors/:id
 */
export const getDoctorById = async (req: Request, res: Response) => {
  try {
    const id = (req.params.id as string).trim();
    
    if (!id || id === 'undefined' || id.length < 12) {
      return res.status(400).json({ message: "System Error: Invalid Physician ID format." });
    }

    console.log(`📡 [HMS GATEWAY] Clinical synchronization initiated for ID: ${id}`);

    // 1. Primary Search: User Account ID
    let physician = await prisma.user.findUnique({
      where: { id },
      include: { doctorProfile: { include: { schedules: true } } }
    });

    // 2. Fallback Search: Medical Profile ID
    if (!physician || !physician.doctorProfile) {
      console.log(`⚠️ User ID match failed. Attempting profile collection fallback...`);
      const profileFallback = await prisma.doctor.findUnique({
        where: { id },
        include: { 
          user: { 
            include: { doctorProfile: { include: { schedules: true } } } 
          } 
        }
      });
      
      if (profileFallback?.user) {
        physician = profileFallback.user;
      }
    }

    if (!physician || physician.role !== 'DOCTOR') {
      return res.status(404).json({ message: "Physician record not found in clinical database." });
    }

    const { password: _, ...safeData } = physician;
    return res.status(200).json(safeData);

  } catch (error: any) {
    console.error("❌ RESOLVER_CRASH:", error.message);
    return res.status(500).json({ message: "Internal gateway failure during record retrieval." });
  }
};

/**
 * 🚀 ATOMIC PROFILE SYNCHRONIZATION
 * @desc    Updates Account and Credentials. Force-sets timestamps if missing.
 * @route   PUT /api/doctors/:id
 */
export const updateDoctor = async (req: Request, res: Response) => {
  try {
    const inputId = (req.params.id as string).trim();
    const { 
      name, email, phone, address, 
      specialization, department, experience, bio 
    } = req.body;

    let targetUser = await prisma.user.findUnique({ where: { id: inputId } });
    if (!targetUser) {
      const profile = await prisma.doctor.findUnique({ where: { id: inputId } });
      if (profile) targetUser = await prisma.user.findUnique({ where: { id: profile.userId } });
    }

    if (!targetUser) return res.status(404).json({ message: "Cannot locate physician account." });

    const updated = await prisma.user.update({
      where: { id: targetUser.id },
      data: {
        name,
        email: email?.toLowerCase().trim(),
        phone,
        address,
        // 🚀 DATA REPAIR: Set createdAt if it was null during update
        createdAt: targetUser.createdAt || new Date(),
        doctorProfile: {
          upsert: {
            create: { 
              specialization: specialization || "General Medicine", 
              department: department || "General", 
              experience: Number(experience) || 0, 
              bio: bio || "" 
            },
            update: { 
              specialization, 
              department, 
              experience: Number(experience) || 0, 
              bio 
            }
          }
        }
      },
      include: { doctorProfile: true }
    });

    console.log(`✅ SYNC_COMPLETE: Profile updated for Dr. ${updated.name}.`);
    return res.status(200).json({ message: "Physician records synchronized successfully.", doctor: updated });
  } catch (error: any) {
    console.error("❌ UPDATE_SYNC_ERROR:", error.message);
    return res.status(500).json({ message: "Failed to synchronize updated credentials." });
  }
};

/**
 * 🚀 CLINICAL AVAILABILITY SYNC
 */
export const updateDoctorSchedule = async (req: Request, res: Response) => {
  try {
    const id = (req.params.id as string).trim();
    const { schedules } = req.body;

    let doctorRecord = await prisma.doctor.findUnique({ where: { userId: id } });
    if (!doctorRecord) doctorRecord = await prisma.doctor.findUnique({ where: { id } });

    if (!doctorRecord) return res.status(404).json({ message: "Clinical profile not found." });

    await prisma.$transaction([
      prisma.doctorSchedule.deleteMany({ where: { doctorId: doctorRecord.id } }),
      prisma.doctorSchedule.createMany({
        data: schedules.map((s: any) => ({ ...s, doctorId: doctorRecord.id }))
      })
    ]);

    return res.status(200).json({ message: "Weekly clinical availability updated." });
  } catch (error: any) {
    console.error("❌ SCHEDULE_SYNC_ERROR:", error.message);
    return res.status(500).json({ message: "Failed to synchronize availability slots." });
  }
};

/**
 * 🗑️ CLINICAL TERMINATION
 */
export const deleteDoctor = async (req: Request, res: Response) => {
  try {
    const id = (req.params.id as string).trim();
    await prisma.user.delete({ where: { id } });
    return res.status(200).json({ message: "Physician record permanently deleted." });
  } catch (error: any) {
    console.error("❌ DELETE_DOCTOR_ERROR:", error.message);
    return res.status(500).json({ message: "Failed to remove physician from database." });
  }
};