import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const pharmacyController = {
  /**
   * 💊 MEDICINE REGISTRATION
   * Creates a new medicine record along with its initial stock batch.
   */
  addMedicine: async (req: Request, res: Response) => {
    try {
      const { 
        name, category, manufacturer, unitPrice, minStockLevel, 
        batchNumber, expiryDate, quantity 
      } = req.body;

      const medicine = await prisma.medicine.create({
        data: {
          name,
          category,
          manufacturer,
          unitPrice: parseFloat(unitPrice),
          minStockLevel: parseInt(minStockLevel),
          inventory: {
            create: {
              batchNumber,
              expiryDate: new Date(expiryDate),
              quantity: parseInt(quantity),
            }
          }
        },
        include: { inventory: true }
      });

      res.status(201).json(medicine);
    } catch (error: any) {
      console.error("❌ Registration Error:", error);
      res.status(500).json({ message: "Failed to register medicine", error: error.message });
    }
  },

  /**
   * 📋 GET ALL MEDICINES
   * Retrieves the full inventory with nested stock batches.
   */
  getAllMedicines: async (req: Request, res: Response) => {
    try {
      const medicines = await prisma.medicine.findMany({
        include: { inventory: true },
        orderBy: { name: 'asc' }
      });
      res.json(medicines);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch inventory" });
    }
  },

  /**
   * 🔍 FETCH SINGLE MEDICINE
   * Fixed: Explicit type check on ID to satisfy Prisma findUnique constraints.
   */
  getMedicineById: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      if (typeof id !== 'string') {
        return res.status(400).json({ message: "Invalid ID format." });
      }

      const medicine = await prisma.medicine.findUnique({
        where: { id: id },
        include: { inventory: true }
      });

      if (!medicine) return res.status(404).json({ message: "Medication not found." });
      res.json(medicine);
    } catch (error) {
      res.status(500).json({ message: "Error fetching medication details." });
    }
  },

  /**
   * 🛠️ UPDATE MEDICINE
   * Fixed: ID string casting and float/int parsing for core specifications.
   */
  updateMedicine: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { name, category, manufacturer, unitPrice, minStockLevel } = req.body;

      if (typeof id !== 'string') {
        return res.status(400).json({ message: "Invalid ID format." });
      }

      const updatedMedicine = await prisma.medicine.update({
        where: { id: id },
        data: {
          name,
          category,
          manufacturer,
          unitPrice: parseFloat(unitPrice),
          minStockLevel: parseInt(minStockLevel),
        }
      });

      res.status(200).json({ 
        message: "Medication record updated.", 
        medicine: updatedMedicine 
      });
    } catch (error: any) {
      console.error("❌ Update Error:", error);
      res.status(500).json({ message: "Failed to update record." });
    }
  },

  /**
   * 🗑️ DELETE MEDICINE
   * Fixed: ID string check for decommissioning items.
   */
  deleteMedicine: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      if (typeof id !== 'string') {
        return res.status(400).json({ message: "Invalid ID format." });
      }

      await prisma.medicine.delete({ where: { id: id } });
      res.status(200).json({ message: "Medicine decommissioned from inventory." });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove medication." });
    }
  },

  /**
   * 🛒 BILLING & SALES (FIFO Transaction)
   * Deducts stock from oldest batches first (First-In, First-Out).
   */
  createSale: async (req: Request, res: Response) => {
    const { patientId, staffId, items, taxAmount, discount, totalAmount, paymentMethod } = req.body;

    try {
      const result = await prisma.$transaction(async (tx) => {
        const sale = await tx.sale.create({
          data: {
            invoiceNo: `INV-${Date.now()}`,
            patientId: patientId || null,
            staffId,
            totalAmount: parseFloat(totalAmount),
            taxAmount: parseFloat(taxAmount),
            discount: parseFloat(discount || 0),
            netAmount: (parseFloat(totalAmount) + parseFloat(taxAmount)) - parseFloat(discount || 0),
            paymentMethod,
            items: {
              create: items.map((item: any) => ({
                medicineId: item.medicineId,
                quantity: parseInt(item.quantity),
                unitPrice: parseFloat(item.unitPrice),
                totalPrice: parseInt(item.quantity) * parseFloat(item.unitPrice),
              }))
            }
          }
        });

        for (const item of items) {
          const batches = await tx.stockBatch.findMany({
            where: { medicineId: item.medicineId, quantity: { gt: 0 } },
            orderBy: { expiryDate: 'asc' }
          });

          let remainingToDeduct = parseInt(item.quantity);
          if (batches.reduce((sum, b) => sum + b.quantity, 0) < remainingToDeduct) {
            throw new Error(`Insufficient stock for ${item.medicineId}.`);
          }

          for (const batch of batches) {
            if (remainingToDeduct <= 0) break;
            const deduction = Math.min(batch.quantity, remainingToDeduct);
            await tx.stockBatch.update({
              where: { id: batch.id },
              data: { quantity: { decrement: deduction } }
            });
            remainingToDeduct -= deduction;
          }
        }
        return sale;
      });

      res.status(201).json(result);
    } catch (error: any) {
      console.error("❌ Billing Error:", error.message);
      res.status(400).json({ message: error.message });
    }
  },

  /**
   * ⚠️ INVENTORY ALERTS
   * Real-time calculation for expiring batches and low stock medications.
   */
  getInventoryAlerts: async (req: Request, res: Response) => {
    try {
      const today = new Date();
      const nextMonth = new Date();
      nextMonth.setMonth(today.getMonth() + 1);

      const expiringSoon = await prisma.stockBatch.findMany({
        where: { expiryDate: { lte: nextMonth, gte: today } },
        include: { medicine: true }
      });

      const allMedicines = await prisma.medicine.findMany({
        include: { inventory: true }
      });

      const lowStock = allMedicines.filter(med => 
        med.inventory.reduce((acc, curr) => acc + curr.quantity, 0) <= med.minStockLevel
      );

      res.json({ expiringSoon, lowStock });
    } catch (error) {
      res.status(500).json({ message: "Alert synchronization failed" });
    }
  }
};