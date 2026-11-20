import nodemailer from 'nodemailer';

export const sendActivationEmail = async ({ to, firstName, userId }) => {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const backendUrl = process.env.BACKEND_URL || 'http://localhost:5000';
  const activationLink = `${backendUrl}/api/register/verify/${userId}`;

  const mailOptions = {
    from: `"دستیار هوشمند بارنامه شهری" <${process.env.EMAIL_USER}>`,
    to,
    subject: 'فعال‌سازی حساب کاربری - دستیار هوشمند بارنامه شهری',
    html: `
      <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background-color: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0;">
        <h2 style="color: #1e3a8a; margin-top: 0;">سلام ${firstName} عزیز، خوش آمدید!</h2>
        <p style="color: #334155; font-size: 14px; line-height: 1.9;">
          ثبت‌نام شما در <strong>دستیار هوشمند بارنامه شهری</strong> با موفقیت انجام شد.
          برای فعال‌سازی حساب کاربری خود، لطفاً روی دکمه زیر کلیک کنید:
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${activationLink}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; font-size: 14px;">
            فعال‌سازی حساب کاربری
          </a>
        </div>
        <p style="color: #64748b; font-size: 12px; line-height: 1.7;">
          در صورتی که دکمه بالا کار نکرد، لینک زیر را در مرورگر خود کپی کنید:<br/>
          <a href="${activationLink}" style="color: #2563eb; word-break: break-all;">${activationLink}</a>
        </p>
      </div>
    `,
  };

  return await transporter.sendMail(mailOptions);
};