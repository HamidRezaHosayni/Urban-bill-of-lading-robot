import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser'; // اضافه شده برای مدیریت کوکی
import mainRouter from './route/index.js';
import { connectDB } from './model/db.js';
import { startMaintenanceSweeper } from './service/submission_queue.js';
import { pruneOldLogs } from './service/logger_service.js';
import { startSubscriptionSweeper } from './service/subscription_service.js';


dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ⚠️ تنظیمات دقیق CORS برای کار با کوکی و فرانت‌اند Next.js
const corsOptions = {
  origin: 'http://localhost:3000', // آدرس دقیق فرانت‌اند شما
  credentials: true,               // اجازه ارسال و دریافت کوکی (حیاتی)
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser()); // Middleware برای خواندن کوکی‌ها

// اتصال روت‌ها
app.use('/api', mainRouter);

// اتصال به دیتابیس و اجرای سرور
connectDB().then(async() => {
   // آزادسازی خودکار تایمر OTP و قفل‌های ۱۵ دقیقه‌ای
  await pruneOldLogs();
  startMaintenanceSweeper(20000);
  startSubscriptionSweeper(60000); // هر ۶۰ ثانیه انقضاها را بررسی می‌کند

  app.listen(PORT, () => {
    console.log(`server is runing ${process.env.BACKEND_URL}`);
  });
});