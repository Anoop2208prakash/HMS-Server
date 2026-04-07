import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

/**
 * 🔐 IDENTITY REGISTRATION
 * @route   POST /api/auth/register
 */
export const register = async (req: Request, res: Response) => {
  try {
    const { 
      name, email, password, role, phone, address, 
      dob, gender, bloodType,
      specialization, department 
    } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(400).json({ message: "An account with this email already exists." });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const avatarUrl = req.file ? req.file.path : "";

    // 🚀 Logic to handle ADMIN, STAFF, DOCTOR, and PATIENT profile creation
    const newUser = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        password: hashedPassword,
        role: role || 'PATIENT',
        avatar: avatarUrl,
        phone,
        address,
        ...(role === 'PATIENT' && {
          patientProfile: {
            create: {
              dob: dob ? new Date(dob) : new Date(),
              gender: gender || 'Other',
              bloodType: bloodType || null,
              vitals: { create: { status: "Normal", type_info: "Initial Registration", color: "normal" } }
            }
          }
        }),
        ...(role === 'DOCTOR' && {
          doctorProfile: {
            create: {
              specialization: specialization || "General Medicine",
              department: department || "General",
              experience: 0
            }
          }
        }),
        // 🛠️ Admins and Staff both receive a Staff Profile for organizational tracking
        ...((role === 'STAFF' || role === 'ADMIN') && {
          staffProfile: {
            create: {
              designation: role === 'ADMIN' ? "System Administrator" : "General Staff",
              department: department || "Administration"
            }
          }
        })
      },
      include: {
        patientProfile: true,
        doctorProfile: true,
        staffProfile: true
      }
    });

    const { password: _, ...userWithoutPassword } = newUser;
    return res.status(201).json({ 
      message: "Clinical identity created successfully!", 
      user: userWithoutPassword 
    });

  } catch (error: any) {
    console.error("❌ REGISTER_ERROR:", error.message);
    return res.status(500).json({ message: "Internal Server Error during registration." });
  }
};

/**
 * 🔐 SECURE LOGIN
 * @route   POST /api/auth/login
 */
export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();
    
    const user = await prisma.user.findUnique({ 
      where: { email: normalizedEmail },
      include: { 
        patientProfile: true, 
        doctorProfile: true,
        staffProfile: true 
      }
    });

    if (!user) return res.status(404).json({ message: "Invalid clinical credentials." });

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) return res.status(401).json({ message: "Invalid clinical credentials." });

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET || 'anoop_industry_secret_key',
      { expiresIn: '1d' }
    );

    const { password: _, ...userWithoutPassword } = user;
    
    // 🛡️ Set HttpOnly Cookie for enhanced security
    res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000 // 1 day
    });

    return res.status(200).json({ 
      message: `Welcome back, ${user.name}!`, 
      token, 
      user: userWithoutPassword 
    });
  } catch (error) {
    console.error("❌ LOGIN_ERROR:", error);
    return res.status(500).json({ message: "Login synchronization failure." });
  }
};

/**
 * 👤 IDENTITY HANDSHAKE (Session Validation)
 * @route   GET /api/auth/profile
 */
export const getProfile = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { 
        patientProfile: { include: { vitals: true } }, 
        doctorProfile: { include: { schedules: true } },
        staffProfile: true 
      }
    });

    if (!user) return res.status(404).json({ message: "Profile session expired." });

    const { password: _, ...safeData } = user;
    return res.status(200).json(safeData);
  } catch (error) {
    return res.status(500).json({ message: "Internal profile synchronization error." });
  }
};

/**
 * 📸 AVATAR SYNCHRONIZATION
 * @route   POST /api/auth/update-avatar
 */
export const updateProfileImage = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    if (!req.file) return res.status(400).json({ message: "No image file provided." });

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { avatar: req.file.path },
      select: { id: true, avatar: true }
    });

    return res.status(200).json({ 
      message: "Identity avatar updated successfully.", 
      avatar: updatedUser.avatar 
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to synchronize profile image." });
  }
};

/**
 * 🔐 SECURE LOGOUT
 * @route   POST /api/auth/logout
 */
export const logout = async (req: Request, res: Response) => {
    try {
        res.clearCookie('token');
        return res.status(200).json({ message: "Session terminated successfully." });
    } catch (error) {
        return res.status(500).json({ message: "Logout failed." });
    }
};