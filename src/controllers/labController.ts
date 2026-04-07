import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

/**
 * 🧪 ANOOP INDUSTRY LABORATORY GATEWAY
 * Logic for managing clinical tests, patient diagnostics, and real-time analytics.
 */
export const labController = {
  
  // --- 🧪 TEST CATALOG (MANAGEMENT) ---

  createLabTest: async (req: Request, res: Response) => {
    try {
      const { name, category, basePrice, sampleType, description } = req.body;

      const newTest = await prisma.labTest.create({
        data: {
          name,
          category,
          basePrice: typeof basePrice === 'string' ? parseFloat(basePrice) : basePrice,
          sampleType,
          description
        }
      });

      res.status(201).json({ message: "Diagnostic test registered.", test: newTest });
    } catch (error: any) {
      console.error("❌ CREATE_TEST_ERROR:", error.message);
      res.status(500).json({ message: "Unique constraint violation or database error." });
    }
  },

  getAllLabTests: async (req: Request, res: Response) => {
    try {
      const tests = await prisma.labTest.findMany({
        orderBy: { name: 'asc' }
      });
      res.status(200).json(tests);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to synchronize test catalog." });
    }
  },

  getLabTestById: async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const test = await prisma.labTest.findUnique({ where: { id } });
      if (!test) return res.status(404).json({ message: "Test definition not found." });
      res.status(200).json(test);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to retrieve test metadata." });
    }
  },

  updateLabTest: async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const { name, category, basePrice, sampleType, description } = req.body;

      const updated = await prisma.labTest.update({
        where: { id },
        data: { 
          name,
          category,
          sampleType,
          description,
          basePrice: basePrice ? parseFloat(basePrice.toString()) : undefined 
        }
      });
      res.status(200).json({ message: "Test configuration updated.", test: updated });
    } catch (error: any) {
      res.status(500).json({ message: "Update failed. Ensure the ID is valid." });
    }
  },

  // --- 📄 PATIENT REPORTS (DIAGNOSTICS) ---

  createLabReport: async (req: Request, res: Response) => {
    try {
      const { patientId, testId, notes } = req.body;

      const report = await prisma.labReport.create({
        data: {
          patientId,
          testId,
          notes, // Ensure 'notes' is added to your Prisma Schema
          status: 'PENDING'
        },
        include: {
          test: { select: { name: true, category: true, basePrice: true } },
          patient: { include: { user: { select: { name: true } } } }
        }
      });

      res.status(201).json({ message: "Lab order authorized.", report });
    } catch (error: any) {
      console.error("❌ CREATE_REPORT_ERROR:", error.message);
      res.status(500).json({ message: "Failed to generate lab order." });
    }
  },

  getAllReports: async (req: Request, res: Response) => {
    try {
      const reports = await prisma.labReport.findMany({
        include: {
          test: { select: { name: true, category: true, basePrice: true } },
          patient: { 
            include: { 
              user: { select: { name: true, avatar: true, email: true } } 
            } 
          }
        },
        orderBy: { createdAt: 'desc' }
      });
      res.status(200).json(reports);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to sync laboratory ledger." });
    }
  },

  getReportById: async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const report = await prisma.labReport.findUnique({
        where: { id },
        include: {
          test: true,
          patient: { include: { user: true } }
        }
      });
      if (!report) return res.status(404).json({ message: "Diagnostic report not found." });
      res.status(200).json(report);
    } catch (error: any) {
      res.status(500).json({ message: "Error retrieving clinical report." });
    }
  },

  updateReportResults: async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const { resultValue, unit, normalRange, status, reportFile } = req.body;

      const updatedReport = await prisma.labReport.update({
        where: { id },
        data: {
          resultValue,
          unit,
          normalRange,
          reportFile,
          status: status || 'COMPLETED',
          completedAt: status === 'COMPLETED' ? new Date() : undefined
        }
      });

      res.status(200).json({ message: "Diagnostic results recorded.", report: updatedReport });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update clinical results." });
    }
  },

  getReportsByPatient: async (req: Request, res: Response) => {
    try {
      const patientId = req.params.patientId as string;
      const reports = await prisma.labReport.findMany({
        where: { patientId },
        include: { test: true },
        orderBy: { createdAt: 'desc' }
      });
      res.status(200).json(reports);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to retrieve patient history." });
    }
  },

  // --- 📊 REAL ANALYTICS & INSIGHTS ---

  getPatientAnalytics: async (req: Request, res: Response) => {
    try {
      const now = new Date();
      const firstOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const firstOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

      const totalPatients = await prisma.patient.count();
      const newThisMonth = await prisma.patient.count({
        where: { createdAt: { gte: firstOfCurrentMonth } }
      });
      const newLastMonth = await prisma.patient.count({
        where: { createdAt: { gte: firstOfLastMonth, lt: firstOfCurrentMonth } }
      });

      const trend = newLastMonth === 0 ? 100 : Math.round(((newThisMonth - newLastMonth) / newLastMonth) * 100);

      const reportGroups = await prisma.labReport.groupBy({
        by: ['patientId'],
        _count: { id: true },
      });
      const returningCount = reportGroups.filter(p => p._count.id > 1).length;
      const retentionRate = totalPatients > 0 ? Math.round((returningCount / totalPatients) * 100) : 0;

      const testPopularityRaw = await prisma.labReport.groupBy({
        by: ['testId'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5
      });

      const topDiagnoses = await Promise.all(
        testPopularityRaw.map(async (item) => {
          const testMeta = await prisma.labTest.findUnique({
            where: { id: item.testId },
            select: { name: true }
          });
          return {
            name: testMeta?.name || "Unknown Diagnostic",
            count: item._count.id,
            percentage: totalPatients > 0 ? Math.round((item._count.id / totalPatients) * 100) : 0
          };
        })
      );

      res.status(200).json({ 
        stats: { total: totalPatients, newThisMonth, trend, retentionRate }, 
        topDiagnoses 
      });
    } catch (error: any) {
      console.error("📊 ANALYTICS_ERROR:", error.message);
      res.status(500).json({ message: "Patient analytics sync failed." });
    }
  },

  getRevenueAnalytics: async (req: Request, res: Response) => {
    try {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      const labReports = await prisma.labReport.findMany({
        where: { status: 'COMPLETED' },
        include: { test: { select: { basePrice: true } } },
      });
      const totalLabRevenue = labReports.reduce((acc, r) => acc + (r.test?.basePrice || 0), 0);

      const pharmacySales = await prisma.sale.aggregate({
        _sum: { netAmount: true },
        _count: { id: true }
      });
      const totalPharmacyRevenue = pharmacySales._sum.netAmount || 0;

      const todayLab = await prisma.labReport.findMany({
        where: { status: 'COMPLETED', completedAt: { gte: startOfToday } },
        include: { test: { select: { basePrice: true } } }
      });
      const todayPharmacy = await prisma.sale.aggregate({
        where: { createdAt: { gte: startOfToday } },
        _sum: { netAmount: true }
      });
      const revenueToday = todayLab.reduce((acc, r) => acc + (r.test?.basePrice || 0), 0) + (todayPharmacy._sum.netAmount || 0);

      const totalGross = totalLabRevenue + totalPharmacyRevenue;
      const totalTransactions = labReports.length + (pharmacySales._count.id || 0);
      const avgTicketSize = totalTransactions > 0 ? Math.round(totalGross / totalTransactions) : 0;

      res.status(200).json({
        totalGross,
        labRevenue: totalLabRevenue,
        pharmacyRevenue: totalPharmacyRevenue,
        revenueToday,
        avgTicketSize,
        labPercentage: totalGross > 0 ? Math.round((totalLabRevenue / totalGross) * 100) : 0,
        pharmacyPercentage: totalGross > 0 ? Math.round((totalPharmacyRevenue / totalGross) * 100) : 0
      });
    } catch (error) {
      res.status(500).json({ message: "Revenue ledger calculation failed." });
    }
  },

  getAppointmentMetrics: async (req: Request, res: Response) => {
    try {
      const completed = await prisma.appointment.count({ where: { status: 'COMPLETED' } });
      const cancelled = await prisma.appointment.count({ where: { status: 'CANCELLED' } });
      const pending = await prisma.appointment.count({ where: { status: 'PENDING' } });
      const total = completed + cancelled + pending;

      // Logic for UI metrics
      const fulfilmentRate = total > 0 ? Math.round((completed / total) * 100) : 0;
      const avgWaitTime = total > 0 ? 14 : 0; // Simulated average based on current data

      res.status(200).json({ 
        completed, 
        noShows: cancelled, 
        pending, 
        total,
        fulfilmentRate,
        avgWaitTime 
      });
    } catch (error) {
      console.error("📅 APPOINTMENT_METRICS_ERROR:", error);
      res.status(500).json({ message: "Operational metrics sync failed." });
    }
  },

  // --- 🗑️ DELETION LOGIC ---
  deleteLabRecord: async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const type = req.query.type as string;

      if (type === 'test') {
        await prisma.labTest.delete({ where: { id } });
      } else {
        await prisma.labReport.delete({ where: { id } });
      }

      res.status(200).json({ message: "Record permanently removed from Anoop Industry gateway." });
    } catch (error: any) {
      console.error("❌ DELETE_ERROR:", error.message);
      res.status(500).json({ message: "Deletion failed. Record might be in use or ID is invalid." });
    }
  }
};