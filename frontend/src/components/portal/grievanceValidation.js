import { z } from "zod";

// Per-step rules for the Report a Grievance form. Django will re-validate on submit.
const coordinate = (min, max, label) =>
  z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= min && Number(v) <= max),
      `Enter a valid ${label} between ${min} and ${max}.`,
    );

export const issueStepSchema = z.object({
  title: z
    .string()
    .trim()
    .min(8, "Give the grievance a short title (at least 8 characters).")
    .max(100, "Keep the title under 100 characters."),
  category: z.string().min(1, "Choose a category."),
  description: z
    .string()
    .trim()
    .min(30, "Describe the issue in at least 30 characters so the department can act on it."),
});

export const locationStepSchema = z.object({
  city: z.string().min(1, "Choose a city."),
  locality: z.string().trim().min(2, "Enter the area or locality."),
  address: z.string().trim().min(10, "Enter the complete address or a nearby landmark."),
  latitude: coordinate(-90, 90, "latitude"),
  longitude: coordinate(-180, 180, "longitude"),
});

// Photograph limits shown to the citizen and enforced before preview.
export const PHOTO_RULES = {
  maxFiles: 5,
  maxBytes: 5 * 1024 * 1024,
  types: ["image/jpeg", "image/png", "image/webp"],
};
