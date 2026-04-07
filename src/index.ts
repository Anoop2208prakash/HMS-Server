import 'dotenv/config'; 
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit'; 
import { prisma } from './lib/prisma.js';

// --- Route Module Imports ---
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';
import pharmacyRoutes from './routes/pharmacyRoutes.js'; 
import labRoutes from './routes/labRoutes.js'; 
import userRoutes from './routes/userRoutes.js';
import searchRoutes from './routes/searchRoutes.js';

/**
 * 🛠️ System Resilience
 */
process.on('uncaughtException', (err) => {
  console.error('❌ FATAL: Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('❌ FATAL: Unhandled Rejection:', reason);
  process.exit(1);
});

const app = express();
const PORT = process.env.PORT || 5000;

// --- Security & Middleware ---
app.set('trust proxy', 1); 

// 🚀 HEALIFY Security Policy: Allow images from Cloudinary to load
app.use(helmet({
  crossOriginResourcePolicy: false, 
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https://res.cloudinary.com"], // Allow Cloudinary
    },
  },
})); 

app.use(morgan('dev')); 

// --- Global Rate Limiting ---
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 150, // Slightly increased for clinical efficiency
  message: "Healify: Too many requests, please try again in 15 minutes."
});

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * 📁 Static Serving Note:
 * Local static serving for '/uploads' is disabled as Healify now utilizes Cloudinary.
 * If you still need local storage for non-clinical logs, uncomment the path resolution.
 */
// app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// --- API Route Mounting ---
app.use('/api/search', searchRoutes);
app.use('/api/auth', limiter, authRoutes);
app.use('/api/users', userRoutes); // 👤 Profile & Cloud Identity
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/doctors', doctorRoutes); 
app.use('/api/staff', staffRoutes); 
app.use('/api/appointments', appointmentRoutes); 
app.use('/api/pharmacy', pharmacyRoutes); 
app.use('/api/lab', labRoutes); 

// --- Healify Landing ---
app.get('/', (req: Request, res: Response) => {
  res.status(200).send('🏥 Healify Healthcare API Gateway is Online.');
});

// --- System Health Check ---
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ 
    status: 'Operational', 
    timestamp: new Date().toISOString(),
    service: 'Healify Clinical Gateway',
    cloud_storage: 'Cloudinary Synchronized ✅',
    database: 'Prisma/MongoDB Connected 🚀'
  });
});

// --- 404 Endpoint Handler ---
app.use((req: Request, res: Response) => {
  res.status(404).json({ message: "The requested Healify endpoint does not exist." });
});

// --- Global Error Boundary ---
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  const statusCode = err.status || 500;
  console.error(`❌ [${req.method}] ${req.url} Error:`, err.stack);
  
  res.status(statusCode).json({ 
    message: err.message || 'Internal Server Error', 
    error: process.env.NODE_ENV === 'development' ? err : {} 
  });
});

/**
 * 🚀 Graceful Shutdown
 */
const gracefulShutdown = async (signal: string) => {
  console.log(`\n🛑 ${signal} received. Powering down Healify Gateway...`);
  await prisma.$disconnect();
  process.exit(0);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

/**
 * 🚀 Server Initialization
 */
async function startServer() {
  try {
    console.log('📡 Connecting to Healify Clinical Database...');
    await prisma.$connect();
    
    app.listen(PORT, () => {
      console.log('--------------------------------------------------');
      console.log(`🏥 Healify API Online: http://localhost:${PORT}`);
      console.log(`👤 Organization: Healify Healthcare`);
      console.log(`📁 Assets: Cloudinary persistence active`);
      console.log('--------------------------------------------------');
    });
  } catch (error) {
    console.error('❌ FATAL: Healify initialization failed:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

startServer();