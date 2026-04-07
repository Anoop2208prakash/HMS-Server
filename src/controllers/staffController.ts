import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

/**
 * 👔 STAFF DIRECTORY
 * @desc    Fetch all administrative staff and admins (Excludes Doctors/Patients)
 * @route   GET /api/staff
 */
export const getAllStaff = async (req: Request, res: Response) => {
  try {
    const staffMembers = await prisma.user.findMany({
      where: { 
        role: { in: ['ADMIN', 'STAFF'] } 
      },
      include: { 
        staffProfile: true 
      },
      orderBy: { createdAt: 'desc' }
    });
    
    return res.status(200).json(staffMembers);
  } catch (error: any) {
    console.error("❌ STAFF_DIRECTORY_ERROR:", error.message);
    return res.status(500).json({ message: "Failed to synchronize staff directory." });
  }
};

/**
 * 🚀 SMART STAFF RESOLVER
 * @desc    Finds Staff by User Account ID OR Staff Profile ID
 * @route   GET /api/staff/:id
 */
export const getStaffById = async (req: Request, res: Response) => {
  try {
    const id = (req.params.id as string).trim();
    
    if (!id || id === 'undefined') {
      return res.status(400).json({ message: "System Error: Missing Staff ID." });
    }

    console.log(`📡 [HMS GATEWAY] Searching staff records for ID: ${id}`);

    // 1. Primary: Search by User Account ID
    let member = await prisma.user.findUnique({
      where: { id },
      include: { staffProfile: true }
    });

    // 2. Fallback: Search by Staff Profile ID
    if (!member || !member.staffProfile) {
      console.log(`⚠️ User ID not found, checking administrative profile collection...`);
      const profileFallback = await prisma.staff.findUnique({
        where: { id },
        include: { 
          user: { 
            include: { staffProfile: true } 
          } 
        }
      });
      
      if (profileFallback?.user) {
        member = profileFallback.user;
      }
    }

    // 3. Role Guard: Ensure they aren't a Doctor or Patient
    if (!member || (member.role !== 'ADMIN' && member.role !== 'STAFF')) {
      console.log(`❌ FAILED: Record ${id} is not an administrative employee.`);
      return res.status(404).json({ message: "Staff member not found in administrative records." });
    }

    console.log(`✅ SUCCESS: Staff member ${member.name} synchronized.`);
    const { password: _, ...safeData } = member;
    return res.status(200).json(safeData);

  } catch (error: any) {
    console.error("❌ STAFF_RESOLVER_CRASH:", error.message);
    return res.status(500).json({ message: "Internal error during staff record retrieval." });
  }
};

/**
 * 🚀 ATOMIC STAFF UPDATE
 * @desc    Synchronizes User details and Administrative credentials simultaneously
 * @route   PUT /api/staff/:id
 */
export const updateStaff = async (req: Request, res: Response) => {
  try {
    const inputId = (req.params.id as string).trim();
    const { 
      name, email, phone, address, role,
      designation, department, shift 
    } = req.body;

    // Resolve the core User ID first
    let targetUser = await prisma.user.findUnique({ where: { id: inputId } });
    if (!targetUser) {
      const profile = await prisma.staff.findUnique({ where: { id: inputId } });
      if (profile) targetUser = await prisma.user.findUnique({ where: { id: profile.userId } });
    }

    if (!targetUser) return res.status(404).json({ message: "Staff account not found." });

    // Prevent non-admins from changing their own role to ADMIN
    // (Optional: Add check if req.user.role !== 'ADMIN')

    const updated = await prisma.user.update({
      where: { id: targetUser.id },
      data: {
        name,
        email: email?.toLowerCase().trim(),
        phone,
        address,
        role: role || targetUser.role,
        staffProfile: {
          upsert: {
            create: { 
              designation: designation || "Staff", 
              department: department || "General", 
              shift: shift || "Day" 
            },
            update: { 
              designation, 
              department, 
              shift 
            }
          }
        }
      },
      include: { staffProfile: true }
    });

    console.log(`✅ SYNC_COMPLETE: Records updated for ${updated.name}.`);
    return res.status(200).json({ message: "Staff records synchronized successfully.", staff: updated });
  } catch (error: any) {
    console.error("❌ STAFF_SYNC_ERROR:", error.message);
    return res.status(500).json({ message: "Failed to update staff records." });
  }
};

/**
 * 🚀 STAFF TERMINATION
 * @desc    Permanently remove staff member and their profile
 * @route   DELETE /api/staff/:id
 */
export const deleteStaff = async (req: Request, res: Response) => {
  try {
    const id = (req.params.id as string).trim();
    
    // We delete the User; Cascade in schema.prisma handles the staffProfile deletion
    await prisma.user.delete({ 
      where: { id } 
    });

    console.log(`🗑️ Record ${id} permanently removed from HMS.`);
    return res.status(200).json({ message: "Staff member permanently removed from the system." });
  } catch (error: any) {
    console.error("❌ DELETE_ERROR:", error.message);
    return res.status(500).json({ message: "Failed to delete staff record." });
  }
};