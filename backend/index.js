import 'dotenv/config';   // ⚠️ باید اولین import باشد — قبل از هر سرویس

import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mainRouter from './route/index.js';
import { connectDB } from './model/db.js';
import { startMaintenanceSweeper } from './service/submission_queue.js';
import { pruneOldLogs } from './service/logger_service.js';
import { startSubscriptionSweeper } from './service/subscription_service.js';
import { startOtpWatcher } from './service/otp_service.js';

const app = express();
const PORT = process.env.PORT || 5000;

const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use('/api', mainRouter);

connectDB().then(async () => {
  await pruneOldLogs();
  startMaintenanceSweeper(20000);
  startOtpWatcher();
  startSubscriptionSweeper(60000);

  app.listen(PORT, () => {
    console.log(`server is runing ${process.env.BACKEND_URL || `http://localhost:${PORT}`}`);
  });
});