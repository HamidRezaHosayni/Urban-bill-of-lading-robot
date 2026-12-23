import express from 'express';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const productsPath = join(__dirname, '../../data/products.json');

let productsData = null;

// لود محصولات (یک بار در حافظه)
const loadProducts = () => {
  if (!productsData) {
    try {
      const fileContent = readFileSync(productsPath, 'utf-8');
      productsData = JSON.parse(fileContent);
      console.log(`✅ Products data loaded: ${productsData.length} products`);
    } catch (error) {
      console.error('❌ Error loading products data:', error.message);
    }
  }
  return productsData;
};

// ─────────── POST /api/product/search ───────────
router.post('/search', authMiddleware, async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || query.length < 2) {
      return res.status(400).json({ success: false, message: 'حداقل ۲ کاراکتر وارد کنید' });
    }

    const data = loadProducts();
    if (!data) {
      return res.status(500).json({ success: false, message: 'داده محصولات بارگذاری نشد. ابتدا اسکریپت fetch-products.js را اجرا کنید.' });
    }

    const queryLower = query.toLowerCase();
    
    // جستجو: نام محصول باید شامل query باشد
    const results = data.filter((product) =>
      product.name.toLowerCase().includes(queryLower)
    );

    // محدود کردن به 20 نتیجه
    const limitedResults = results.slice(0, 20);

    res.json({ success: true, data: limitedResults });
  } catch (error) {
    console.error('Product Search Error:', error.message);
    res.status(500).json({ success: false, message: 'خطا در جستجوی محصول' });
  }
});

// ─────────── GET /api/product/all ───────────
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const data = loadProducts();
    if (!data) {
      return res.status(500).json({ success: false, message: 'داده محصولات بارگذاری نشد' });
    }
    res.json({ success: true, data, count: data.length });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطا' });
  }
});

export default router;