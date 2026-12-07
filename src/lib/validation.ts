import { z } from "zod";
import { normalizePhone } from "./phone";
import { STATUSES } from "./status";

export const contactInputSchema = z.object({
  company_name: z.string().trim().min(1, "Company name is required").max(200, "Company name is too long"),
  person_name: z.string().trim().max(150, "Person name is too long").default(""),
  phone_number: z
    .string()
    .trim()
    .min(5, "Phone number is required")
    .max(30, "Phone number is too long")
    .refine((v) => normalizePhone(v) !== null, "Enter a valid phone number (e.g. 9876543210 or +91 98765 43210)"),
});
export type ContactInput = z.infer<typeof contactInputSchema>;

export const statusSchema = z.enum(STATUSES);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), "Use at least one letter and one number");

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your full name").max(100),
    email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
    password: passwordSchema,
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  password: z.string().min(1, "Enter your password").max(72),
});

export const uuidSchema = z.string().uuid();
