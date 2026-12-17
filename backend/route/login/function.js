import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'شناسه ورود باید حداقل ۳ کاراکتر باشد'),
  password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد'),
});

export const buildIdentifierFilter = (identifier) => {
  const id = identifier.trim();
  return {
    $or: [
      { mobile: id },
      { email: id.toLowerCase() },
      { username: id },
    ],
  };
};

export const hasSubscription = (user) => Boolean(user.subscriptionPlan || user.subscription);