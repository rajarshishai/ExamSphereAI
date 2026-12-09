
import dns from 'node:dns';
import mongoose from 'mongoose';

// Ensure reliable SRV resolution on Windows environments
try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch {
  // Ignore fallback error if already configured
}

// Disable buffering so queries fail-fast when offline and immediately use resilient fallbacks
mongoose.set('bufferCommands', false);

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let isConnecting = false;
let hasLoggedBanner = false;

export const isDatabaseConnected = (): boolean => {
  return mongoose.connection.readyState === 1;
};

export const connectDB = async (): Promise<boolean> => {
  if (isConnecting || isDatabaseConnected()) {
    return isDatabaseConnected();
  }

  isConnecting = true;

  try {
    const rawMongoUrl = process.env.MONGO_URL;
    if (!rawMongoUrl) {
      console.warn('⚠️ MONGO_URL missing in Backend/.env. Running with in-memory fallback.');
      isConnecting = false;
      return false;
    }

    const mongoUrl = rawMongoUrl.trim();

    // Connect to MongoDB Atlas
    await mongoose.connect(mongoUrl, {
      serverSelectionTimeoutMS: 5000,
    });

    console.log('-----------------------------------');
    console.log(' ✓ MongoDB Atlas Connected Successfully!');
    console.log(` Database: ${mongoose.connection.name}`);
    console.log(` Host: ${mongoose.connection.host}`);
    console.log('-----------------------------------');

    isConnecting = false;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    return true;
  } catch (error: any) {
    isConnecting = false;

    if (!hasLoggedBanner) {
      hasLoggedBanner = true;
      console.warn('\n=============================================================');
      console.warn('⚠️  MongoDB Atlas Connection Pending (IP Whitelist Required)');
      console.warn('Backend is running in RESILIENT MODE with instant local fallback.');
      console.warn('To enable persistent MongoDB storage:');
      console.warn('1. Visit: https://cloud.mongodb.com/ > Security > Network Access');
      console.warn('2. Add your current public IP (or 0.0.0.0/0 for unrestricted access).');
      console.warn(`Reason: ${error?.message || 'Topology unavailable'}`);
      console.warn('Background auto-retry active...');
      console.warn('=============================================================\n');
    } else {
      console.log('[MongoDB Auto-Retry]: Attempting Atlas connection in background...');
    }

    // Schedule background retry every 20s
    if (!retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        connectDB().catch(() => {});
      }, 20000);
    }

    return false;
  }
};

export default connectDB;
