import { z } from "zod";

export const optionalText = z.string().trim().optional().transform((v) => (v ? v : null));
export const requiredText = (label: string) => z.string().trim().min(1, `${label} is required`);

export const optionalEmail = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email address")
  .transform((v) => (v ? v : null));

export const optionalUrl = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(v), "Enter a valid web address")
  .transform((v) => (v ? (/^https?:\/\//i.test(v) ? v : `https://${v}`) : null));

export const optionalPhone = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^[+()\d\s.-]{6,20}$/.test(v), "Enter a valid phone number")
  .transform((v) => (v ? v : null));

export const money = (label: string, { min = 0, positive = false } = {}) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v : v.trim() === "" ? NaN : Number(v)))
    .refine((v) => Number.isFinite(v), `${label} must be a number`)
    .refine((v) => (positive ? v > 0 : v >= min), positive ? `${label} must be greater than 0` : `${label} cannot be negative`);

export const integer = (label: string, { min = 0 } = {}) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => (typeof v === "number" ? v : v.trim() === "" ? 0 : Number(v)))
    .refine((v) => Number.isInteger(v) && v >= min, `${label} must be a whole number of at least ${min}`);

export const requiredDate = (label: string) => z.string().min(1, `${label} is required`);
export const optionalDate = z.string().optional().transform((v) => (v ? v : null));
