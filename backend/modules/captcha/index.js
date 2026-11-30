import mathImageReader, { cleanup } from './math-image-reader/index.js';

const result = await mathImageReader({
  url: 'https://barname.utcms.ir/DNTCaptchaImage/Show?data=igOpvnuiKTd03NOxVXgGzhR-lZA-8VdTJILOGtsLS1uclBOOzdkRW_gNCUDLawVrO8t-4QRZYD7ec4LUKByv1Q',
  // saveImages: true,          // 🔧 فقط برای تست — در Production حذف یا false کن
  // saveImagesDir: 'debug-images',
});

console.log(result);

await cleanup();