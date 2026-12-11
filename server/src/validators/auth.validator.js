const { z } = require('zod');

const emailSchema = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address')
  .max(254, 'Email cannot exceed 254 characters');

const registerSchema = {
  body: z
    .object({
      name: z
        .string({ required_error: 'Name is required' })
        .trim()
        .min(2, 'Name must be at least 2 characters')
        .max(80, 'Name cannot exceed 80 characters'),
      email: emailSchema,
      password: z
        .string({ required_error: 'Password is required' })
        .min(8, 'Password must be at least 8 characters')
        .max(128, 'Password cannot exceed 128 characters')
        .regex(/[A-Za-z]/, 'Password must include at least one letter')
        .regex(/[0-9]/, 'Password must include at least one number'),
    })
    .strict(),
};

const loginSchema = {
  body: z
    .object({
      email: emailSchema,
      password: z
        .string({ required_error: 'Password is required' })
        .min(1, 'Password is required')
        .max(128, 'Password cannot exceed 128 characters'),
    })
    .strict(),
};

module.exports = {
  registerSchema,
  loginSchema,
};
