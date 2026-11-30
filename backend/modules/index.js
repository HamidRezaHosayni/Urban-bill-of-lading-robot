import { registerInitial, verifyOtp } from './barname-bot/index.js';

// ═══════════════════════════════════════════════════════════════
// مثال ۱: ثبت اولیه بارنامه با داده‌های واقعی
// ═══════════════════════════════════════════════════════════════

const registerResult = await registerInitial({
  nationalCode: '0533160111',
  password: 'Ss_871140611',
  barnameData: {
    // ─── اطلاعات فرستنده ───
    senderFirstName: 'علی',
    senderLastName: 'محمدی',
    senderMobile: '09120000000',
    senderNationalCode: '0533160111',
    senderTelNumber: '02100000000',
    senderPostalCode: '1234567890',

    // ─── اطلاعات گیرنده ───
    receiverFirstName: 'رضا',
    receiverLastName: 'احمدی',
    receiverMobile: '09120000000',
    receiverNationalCode: '0533160111',
    receiverTelNumber: '02100000000',
    receiverPostalCode: '1234567890',

    // ─── اطلاعات راننده ───
    driverNationalCode: '0533160111',

    // ─── اطلاعات مبدأ ───
    sourceAddress: 'تهران، محله ونک (کاووسيه)، عطار، ونک',
    sourceCityName: 'تهران',
    sourceCityId: 1,
    sourceLatM: '35.764663',
    sourceLonM: '51.4058606',
    sourcePostalCode: '1234567890',

    // ─── اطلاعات مقصد ───
    DestinationAddress: 'تهران، دکتر آیت، سرسبز-ایستگاه مترو سرسبز',
    DestinationCityName: 'تهران',
    destCityId: 14,
    destLatM: '35.7355651',
    destLonM: '51.4949798',
    DestinationPostalCode: '1234567890',

    // ─── اطلاعات پلاک ───
    t1: '16',
    t2: '32',
    t3: '21',
    t4: '297',
    truckId: 16,

    // ─── اطلاعات مالی ───
    rent: '5000000',
    preRent: '0',
    postRent: '5000000',
    value: '100000000',

    // ─── اطلاعات کالا ───
    loadList: [
      {
        ID: '1',
        ProductId: '987',
        Wheight: '10',
        PackTypeId: '10',
        Description: 'توضیحات',
        BoxNum: '1',
        Name: 'نام کالا'
      }
    ],

    // ─── سایر فیلدها ───
    SendSMS: true,
    IsCompanySender: false,
    IsCompanyReceiver: false,
  },
});

console.log('═══════════════════════════════════════');
console.log('نتیجه ثبت اولیه:');
console.log(registerResult);
console.log('═══════════════════════════════════════');

// ─── بررسی نتیجه ───
if (registerResult.success) {
  console.log('✅ ثبت اولیه موفق بود!');
  console.log('📄 documentId:', registerResult.data.documentId);
  console.log('📱 OTP مورد نیاز:', registerResult.data.isOtpNeeded);
  console.log('⏰ اعتبار OTP:', registerResult.data.otpValidityMinutes, 'دقیقه');

  // ─── مثال ۲: تأیید OTP (بعد از دریافت کد پیامکی) ───
  // const otpResult = await verifyOtp({
  //   nationalCode: '0533160111',
  //   mobile: '09120000000',
  //   code: '123456', // کد ۶ رقمی پیامک شده
  // });

  // console.log('═══════════════════════════════════════');
  // console.log('نتیجه تأیید OTP:');
  // console.log(otpResult);
  // console.log('═══════════════════════════════════════');

  // if (otpResult.success) {
  //   console.log('✅ بارنامه با موفقیت ثبت نهایی شد!');
  //   console.log('🔑 کد رهگیری:', otpResult.data.trackingCode);
  // } else {
  //   console.log('❌ خطا در تأیید OTP:', otpResult.error.message);
  // }
} else {
  console.log('❌ خطا در ثبت اولیه:', registerResult.error.message);
  console.log('مرحله خطا:', registerResult.error.stage);
  if (registerResult.error.serverResponse) {
    console.log('پاسخ سرور:', registerResult.error.serverResponse);
  }
}