import { z } from "zod";

/** Passwords for admin accounts: at least 12 characters with letters and digits. */
export const adminPasswordSchema = z
  .string()
  .min(12, "Минимум 12 символов")
  .max(200)
  .regex(/[A-Za-z]/, "Нужна хотя бы одна буква")
  .regex(/\d/, "Нужна хотя бы одна цифра");

export const ADMIN_PASSWORD_HINT = "Минимум 12 символов, буквы и цифры";
