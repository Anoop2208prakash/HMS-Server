import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

/**
 * 🩺 HEALIFY CLINICAL QUEUE
 * @desc    Fetch appointments for the logged-in doctor with latest triage data
 * @route   GET /api/appointments/doctor-me
 */
export const getDoctorMeAppointments = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    let whereClause: any = {};

    // 1. Role-Based Filtering
    if (user.role === 'DOCTOR') {
      const doctor = await prisma.doctor.findUnique({ where: { userId: user.id } });
      if (!doctor) return res.status(403).json({ message: "Healify doctor profile not found." });
      whereClause.doctorId = doctor.id;
    } 
    else if (user.role !== 'ADMIN') {
      return res.status(403).json({ message: "Unauthorized access to clinical gateway." });
    }

    // 2. Fetch queue with Patient identity and latest Vitals
    const appointments = await prisma.appointment.findMany({
      where: whereClause,
      include: {
        patient: {
          include: {
            user: { select: { name: true, avatar: true } },
            vitals: { 
              orderBy: { createdAt: 'desc' }, 
              take: 1 
            }
          }
        },
        doctor: {
          include: { user: { select: { name: true } } }
        }
      },
      orderBy: { date: 'asc' }
    });

    // 3. Format for the UI
    const formatted = appointments.map(app => {
      const rawDoctorName = app.doctor?.user?.name || "Unknown";
      const cleanDoctorName = rawDoctorName.replace(/^(Dr\.\s*)+/i, '');
      const latestVitals = app.patient.vitals[0];

      return {
        id: app.id,
        time: new Date(app.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
        date: app.date,
        patientName: app.patient.user.name,
        // Using HLFY prefix for clinical traceability
        patientId: `HLFY-P-${app.patient.id.slice(-4).toUpperCase()}`,
        doctorName: `Dr. ${cleanDoctorName}`,
        reason: app.reason || 'General Consultation',
        status: app.status,
        vitals: {
          status: latestVitals?.status || 'No Records',
          color: latestVitals?.color || 'normal'
        }
      };
    });

    return res.status(200).json(formatted);
  } catch (error: any) {
    console.error("❌ HEALIFY_QUEUE_ERROR:", error.message);
    return res.status(500).json({ message: "Failed to load clinical queue." });
  }
};

/**
 * 🔍 APPOINTMENT RESOLVER
 * @desc    Fetches full clinical details (Notes, Rx, Vitals) for the Consultation Room
 */
export const getAppointmentById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const appointment = await prisma.appointment.findUnique({
      where: { id: id as string },
      include: {
        patient: { 
          include: { 
            user: true,
            vitals: { orderBy: { createdAt: 'desc' }, take: 1 } 
          } 
        },
        doctor: { include: { user: true } }
      }
    });

    if (!appointment) return res.status(404).json({ message: "Clinical record not found in Healify Cloud." });
    
    return res.status(200).json(appointment);
  } catch (error: any) {
    console.error("❌ HEALIFY_FETCH_ERROR:", error.message);
    return res.status(500).json({ message: "Internal failure during record retrieval." });
  }
};

/**
 * 🔄 STATUS & CLINICAL SYNC
 * @desc    Updates appointment status and persists clinical findings, prescriptions AND vitals
 */
export const updateAppointment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { 
      status, 
      date, 
      reason, 
      clinicalNotes, 
      diagnosis, 
      prescriptions, 
      labTests,
      vitals // From Healify ConsultationRoom.tsx
    } = req.body;

    // 1. Update Appointment Primary Record
    const updated = await prisma.appointment.update({
      where: { id: id as string },
      data: { 
        ...(status && { status }), 
        ...(date && { date: new Date(date) }),
        ...(reason && { reason }),
        ...(clinicalNotes !== undefined && { clinicalNotes }),
        ...(diagnosis !== undefined && { diagnosis }),
        ...(prescriptions !== undefined && { prescriptions }), 
        ...(labTests !== undefined && { labTests })
      }
    });

    // 2. Persist Vitals into a new historical record for the patient
    if (vitals && (vitals.bpm || vitals.bloodPressure || vitals.temperature)) {
      await prisma.vitals.create({
        data: {
          patientId: updated.patientId,
          heartRate: vitals.bpm ? parseInt(vitals.bpm) : undefined,
          bloodPressure: vitals.bloodPressure || undefined,
          temperature: vitals.temperature || undefined,
          status: status === 'COMPLETED' ? "Validated Record" : "Draft Progress",
          color: "normal",
          type_info: "Clinical Examination"
        }
      });
    }

    return res.status(200).json({ 
      message: "Healify clinical record and vitals synchronized.", 
      appointment: updated 
    });
  } catch (error: any) {
    console.error("❌ HEALIFY_SYNC_ERROR:", error.message);
    return res.status(500).json({ message: "Cloud synchronization failed." });
  }
};

/**
 * 📅 PATIENT'S PERSONAL SCHEDULE
 */
export const getPatientMeAppointments = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    const patient = await prisma.patient.findUnique({ where: { userId } });
    if (!patient) return res.status(403).json({ message: "Patient identity not found." });

    const appointments = await prisma.appointment.findMany({
      where: { patientId: patient.id },
      include: {
        doctor: { include: { user: { select: { name: true } } } }
      },
      orderBy: { date: 'desc' }
    });

    return res.status(200).json(appointments);
  } catch (error: any) {
    return res.status(500).json({ message: "Failed to load personal clinical history." });
  }
};

/**
 * 📝 CLINICAL SCHEDULER
 */
export const bookAppointment = async (req: Request, res: Response) => {
  try {
    const { patientId, doctorId, date, reason } = req.body;

    const appointment = await prisma.appointment.create({
      data: {
        date: new Date(date),
        reason,
        status: "PENDING",
        patientId,
        doctorId
      },
      include: { 
        patient: { include: { user: { select: { name: true, email: true } } } }, 
        doctor: { include: { user: { select: { name: true } } } } 
      }
    });

    return res.status(201).json({ message: "Healify appointment scheduled.", appointment });
  } catch (error: any) {
    return res.status(500).json({ message: "Booking synchronization failed." });
  }
};

/**
 * 📋 GLOBAL DIRECTORY
 */
export const getAllAppointments = async (req: Request, res: Response) => {
  try {
    const appointments = await prisma.appointment.findMany({
      include: {
        patient: { select: { user: { select: { name: true, avatar: true, phone: true } } } },
        doctor: { select: { user: { select: { name: true } }, specialization: true } }
      },
      orderBy: { date: 'asc' }
    });
    return res.status(200).json(appointments);
  } catch (error: any) {
    return res.status(500).json({ message: "Failed to load Healify clinical directory." });
  }
};

/**
 * 🗑️ RECORD PURGE
 */
export const deleteAppointment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.appointment.delete({ where: { id: id as string } });
    return res.status(200).json({ message: "Clinical record removed from Healify Cloud." });
  } catch (error: any) {
    return res.status(500).json({ message: "Record termination failed." });
  }
};