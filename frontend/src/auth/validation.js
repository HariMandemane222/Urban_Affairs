import { z } from "zod";

// Shared form rules. The Django API must enforce the same rules on the server.
const email = z
  .string()
  .trim()
  .min(1, "Please enter your email address.")
  .email("Please enter a valid email address.")
  .max(255);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Please enter your password."),
});

export const forgotPasswordSchema = z.object({ email });

const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Use fewer than 128 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

export const resetPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

// Citizen details shared by registration and the portal profile form
const citizenDetails = {
  fullName: z.string().trim().min(2, "Please enter your full name.").max(100),
  email,
  // Indian mobile numbers: 10 digits starting 6–9, optional +91 prefix
  mobile: z
    .string()
    .trim()
    .regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
  city: z.string().min(1, "Please choose your city."),
  address: z.string().trim().min(10, "Please enter your full residential address.").max(300),
};

export const profileSchema = z.object(citizenDetails);

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Please enter your current password."),
    password: newPassword,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const registerSchema = z
  .object({
    ...citizenDetails,
    password: newPassword,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { error: "You must accept the terms to continue." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

// Runs a schema and returns { data } or { errors: { field: firstMessage } }.
export function validate(schema, values) {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data };
  const errors = {};
  for (const issue of result.error.issues) errors[issue.path[0]] ??= issue.message;
  return { errors };
}
