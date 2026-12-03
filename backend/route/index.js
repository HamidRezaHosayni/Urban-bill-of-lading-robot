import express from 'express';
import loginRoutes from './login/index.js';
import registerRoutes from './register/index.js';
import authRouter from './auth/index.js';
import driverRouter from './driver/index.js';
import waybillRouter from './waybill/index.js';
import historyRouter from './history/index.js';


const router = express.Router();

// معرفی روت لاگین: /api/login
router.use('/login', loginRoutes);
router.use('/register', registerRoutes);
router.use('/auth', authRouter);
router.use('/driver', driverRouter);
router.use('/waybill', waybillRouter);
router.use('/history', historyRouter);



export default router;