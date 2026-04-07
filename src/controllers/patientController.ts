import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

/**
 * 👤 PATIENT DIRECTORY
 * @route   GET /api/patients
 */
export const getAllPatients = async (req: Request, res: Response) => {
  try {
    const patients = await prisma.user.findMany({
      where: { role: 'PATIENT' },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        phone: true,
        address: true,
        patientProfile: {
          include: {
            vitals: {
              orderBy: { createdAt: 'desc' },
              take: 1 
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const safePatients = patients.map(p => ({
      ...p,
      name: p.name || 'Unknown Patient',
      email: p.email || 'No Email',
      phone: p.phone || 'N/A'
    }));

    return res.status(200).json(safePatients);
  } catch (error: any) {
    console.error("❌ PATIENT_DIRECTORY_ERROR:", error.message);
    return res.status(500).json({ message: "Failed to synchronize patient directory." });
  }
};

/**
 * 🚀 PATIENT RESOLVER
 * @route   GET /api/patients/:id
 */
export const getPatientById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // 1. Validation
    if (!id || id === 'undefined') {
      return res.status(400).json({ message: "Invalid Patient ID provided." });
    }

    const patient = await prisma.user.findFirst({
      where: { 
        id: id as string, // 🛠️ FIXED: Explicit cast to string
        role: 'PATIENT'
      },
      include: { 
        patientProfile: {
          include: { vitals: true }
        }
      }
    });

    if (!patient) {
      return res.status(404).json({ message: "Clinical record not found." });
    }

    return res.status(200).json(patient);
  } catch (error: any) {
    console.error("❌ PATIENT_RESOLVER_ERROR:", error.message);
    return res.status(500).json({ message: "Internal failure during record retrieval." });
  }
};

/**
 * 🚀 PATIENT SYNC
 * @route   PUT /api/patients/:id
 */
export const updatePatient = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, email, phone, address, gender, bloodType, dob, vitals } = req.body;

    if (!id) return res.status(400).json({ message: "ID is required" });

    const updatedUser = await prisma.user.update({
      where: { id: id as string }, // 🛠️ FIXED: Explicit cast to string
      data: {
        name,
        email: email?.toLowerCase().trim(),
        phone,
        address,
        patientProfile: {
          update: {
            gender,
            bloodType,
            dob: dob ? new Date(dob) : undefined,
            vitals: vitals ? {
              deleteMany: {}, 
              create: vitals   
            } : undefined
          }
        }
      },
      include: { 
        patientProfile: {
          include: { vitals: true }
        }
      }
    });

    return res.status(200).json({ 
      message: "Patient record synchronized.", 
      patient: updatedUser 
    });
  } catch (error: any) {
    console.error("❌ PATIENT_SYNC_ERROR:", error.message);
    return res.status(500).json({ message: "Critical synchronization failure." });
  }
};

/**
 * 🗑️ RECORD TERMINATION
 */
export const deletePatient = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    if (!id) return res.status(400).json({ message: "ID is required" });

    await prisma.user.delete({ 
      where: { id: id as string } // 🛠️ FIXED: Explicit cast to string
    });
    
    return res.status(200).json({ message: "Patient record permanently removed." });
  } catch (error: any) {
    console.error("❌ PATIENT_DELETE_ERROR:", error.message);
    return res.status(500).json({ message: "Clinical record termination failed." });
  }
};