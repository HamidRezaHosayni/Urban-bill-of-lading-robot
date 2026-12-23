import express from 'express';
import loginRoutes from './login/index.js';
import registerRoutes from './register/index.js';
import authRouter from './auth/index.js';
import driverRouter from './driver/index.js';
import waybillRouter from './waybill/index.js';
import historyRouter from './history/index.js';
import driverGroupRouter from './driver-group/index.js';
import usersRouter from './users/index.js';
import systemLogsRouter from './system-logs/index.js';
import paymentRouter from './payment/index.js';
import subscriptionRouter from './subscription/index.js';
import otpRouter from './otp/index.js';
import cityRoutes from './city/index.js';  
import productRoutes from './product/index.js';


const router = express.Router();

// معرفی روت لاگین: /api/login
router.use('/login', loginRoutes);
router.use('/register', registerRoutes);
router.use('/auth', authRouter);
router.use('/driver', driverRouter);
router.use('/waybill', waybillRouter);
router.use('/history', historyRouter);
router.use('/driver-group', driverGroupRouter);
router.use('/users', usersRouter);
router.use('/system-logs', systemLogsRouter);
router.use('/payment', paymentRouter);
router.use('/subscription', subscriptionRouter);
router.use('/otp', otpRouter);
router.use('/city', cityRoutes);
router.use('/product', productRoutes);



export default router;