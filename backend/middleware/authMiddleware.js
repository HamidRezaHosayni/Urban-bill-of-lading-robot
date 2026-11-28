import jwt from 'jsonwebtoken';
import { UserModel } from '../model/userModel.js';

// میدل‌ور برای بررسی کوکی و ست کردن اطلاعات کاربر در req.user
export const authMiddleware = async (req, res, next) => {
  try {
    const token = req.cookies.auth_token;
    
    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'دسترسی غیرمجاز. لطفاً وارد شوید.' 
      });
    }

    const secret = process.env.JWT_SECRET || 'your_super_secret_jwt_key_change_me';
    const decoded = jwt.verify(token, secret);
    
    // دریافت اطلاعات به‌روز کاربر از دیتابیس (نه از توکن، برای اطمینان از صحت)
    const user = await UserModel.findById(decoded._id).select('-password');
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'کاربر یافت نشد.' 
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ 
        success: false, 
        message: 'حساب کاربری شما غیرفعال است.' 
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        success: false, 
        message: 'توکن شما منقضی شده است. لطفاً دوباره وارد شوید.' 
      });
    }
    return res.status(401).json({ 
      success: false, 
      message: 'توکن نامعتبر است.' 
    });
  }
};

// میدل‌ور مخصوص محدود کردن دسترسی به ادمین
export const adminMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ 
      success: false, 
      message: 'دسترسی به این بخش فقط برای مدیران سیستم مجاز است.' 
    });
  }
  next();
};