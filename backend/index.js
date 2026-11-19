import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mainRouter from './route/index.js';
import { connectDB } from './model/db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// اتصال روت‌ها
app.use('/api', mainRouter);

// اتصال به دیتابیس و اجرای سرور
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
});