import express from 'express';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const citiesPath = join(__dirname, '../../data/cities.json');

let citiesData = null;

const loadCities = () => {
  if (!citiesData) {
    try {
      const fileContent = readFileSync(citiesPath, 'utf-8');
      citiesData = JSON.parse(fileContent);
      console.log(`✅ Cities data loaded: ${citiesData.provinces.length} provinces`);
    } catch (error) {
      console.error('❌ Error loading cities data:', error.message);
    }
  }
  return citiesData;
};

router.post('/search', authMiddleware, async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || query.length < 2) {
      return res.status(400).json({ success: false, message: 'حداقل ۲ کاراکتر وارد کنید' });
    }

    const data = loadCities();
    if (!data) {
      return res.status(500).json({ success: false, message: 'داده شهرها بارگذاری نشد' });
    }

    const queryLower = query.toLowerCase();
    const results = [];

    for (const province of data.provinces) {
      const provinceMatch = province.name.toLowerCase().includes(queryLower);
      
      for (const city of province.cities) {
        const cityMatch = city.name.toLowerCase().includes(queryLower);
        
        if (provinceMatch || cityMatch) {
          results.push({
            province: province.name,
            city: city.name,
            cityId: city.id || 0, 
            address: `${city.name}, ${province.name}`,
            lat: city.lat || null,
            lng: city.lng || null,
          });
        }
      }
    }

    const limitedResults = results.slice(0, 10);

    res.json({ success: true, data: limitedResults });
  } catch (error) {
    console.error('City Search Error:', error.message);
    res.status(500).json({ success: false, message: 'خطا در جستجوی شهر' });
  }
});

export default router;