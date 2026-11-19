import express from 'express';
import loginRoutes from './login/index.js';

const router = express.Router();

// معرفی روت لاگین: /api/login
router.use('/login', loginRoutes);

export default router;