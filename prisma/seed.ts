import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = 'Anoop2208';
  const hashedPassword = await bcrypt.hash(password, 10);

  console.log('🌱 Seeding Anoop Industry HMS Demo Accounts...');

  // 1. 🛡️ System Administrator
  await prisma.user.upsert({
    where: { email: 'admin@hospital.com' },
    update: {},
    create: {
      email: 'admin@hospital.com',
      name: 'Anoop Prakash',
      password: hashedPassword,
      role: 'ADMIN',
      staffProfile: {
        create: {
          designation: 'Chief Administrator',
          department: 'Operations'
        }
      }
    }
  });
  console.log(`✅ Admin: admin@hospital.com / ${password}`);

  // 2. 🩺 Clinical Doctor
  await prisma.user.upsert({
    where: { email: 'doctor@hospital.com' },
    update: {},
    create: {
      email: 'doctor@hospital.com',
      name: 'Dr. Anoop Prakash',
      password: hashedPassword,
      role: 'DOCTOR',
      doctorProfile: {
        create: {
          specialization: 'General Surgery',
          department: 'Surgical Wing',
          experience: 10
        }
      }
    }
  });
  console.log(`✅ Doctor: doctor@hospital.com / ${password}`);

  // 3. 👤 Demo Patient
  await prisma.user.upsert({
    where: { email: 'patient@hospital.com' },
    update: {},
    create: {
      email: 'patient@hospital.com',
      name: 'Demo Patient',
      password: hashedPassword,
      role: 'PATIENT',
      patientProfile: {
        create: {
          dob: new Date('1995-08-22'),
          gender: 'Male',
          bloodType: 'O+',
          vitals: {
            create: {
              status: "Normal",
              type_info: "Initial Registration",
              color: "normal"
            }
          }
        }
      }
    }
  });
  console.log(`✅ Patient: patient@hospital.com / ${password}`);

  console.log('\n🚀 All clinical demo accounts are synchronized and live.');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    // After running 'npm i --save-dev @types/node', this error will go away
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });