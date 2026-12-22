import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter.')
  .regex(/[0-9]/, 'Password must contain a number.')
  .refine((value) => value === value.trim(), 'Password cannot start or end with spaces.');

export const signUpSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters.')
      .max(80, 'Name must be at most 80 characters.'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, 'Email is too long.')
      .pipe(z.email('Enter a valid email address.')),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    terms: z.boolean().refine((accepted) => accepted, {
      message: 'You must accept the Terms of Service and Privacy Policy.',
    }),
  })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Email is too long.')
    .pipe(z.email('Enter a valid email address.')),
  password: z
    .string()
    .min(1, 'Password is required.')
    .max(72, 'Password must be at most 72 characters.'),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;