import { z } from 'zod'

// Client-side mirrors of the server schemas (SERVER_PLAN §2.3). They exist to
// catch mistakes before a round trip — the server validates independently and
// remains the authority. Where the two disagree, the server wins.

const amountString = z
  .string()
  .min(1, 'Введіть суму')
  .regex(/^\d+$/, 'Некоректна сума')
  .refine((v) => BigInt(v) > 0n, 'Сума має бути більшою за нуль')

export const loginSchema = z.object({
  email: z.string().email('Некоректна пошта'),
  password: z.string().min(1, 'Введіть пароль'),
})

export const registerSchema = z.object({
  email: z.string().email('Некоректна пошта'),
  password: z.string().min(8, 'Мінімум 8 символів'),
  displayName: z.string().trim().min(2, 'Мінімум 2 символи').max(80),
})

export const transferSchema = z.object({
  toUserId: z.string().min(1, 'Оберіть отримувача'),
  currency: z.string().length(3),
  amount: amountString,
  comment: z.string().trim().max(280, 'До 280 символів').optional().or(z.literal('')),
})
