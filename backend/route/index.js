import express from 'express';
import loginRoutes from './login/index.js';
import registerRoutes from './register/index.js';
import authRouter from './auth/index.js';


const router = express.Router();

// معرفی روت لاگین: /api/login
router.use('/login', loginRoutes);
router.use('/register', registerRoutes);
router.use('/auth', authRouter);

export default router;