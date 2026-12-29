import { z } from "zod";
import { normalizePortfolioUrl } from "@/lib/portfolio-url";

export const CAREER_RESUME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const CAREER_RESUME_EXTENSIONS = [".pdf", ".doc", ".docx"] as const;
export const CAREER_RESUME_MAX_BYTES = 10 * 1024 * 1024;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((value, ctx) => {
    if (!value) return undefined;
    try {
      return normalizePortfolioUrl(value);
    } catch {
      ctx.addIssue({ code: "custom", message: "Enter a valid link" });
      return z.NEVER;
    }
  });

export const careerApplicationSchema = z.object({
  jobSlug: z.string().trim().min(1),
  fullName: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email").max(200),
  phone: optionalText(40),
  affiliation: optionalText(160),
  portfolioUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  otherLinks: optionalText(1000),
  note: optionalText(2000),
  website: z.string().optional(),
});

export type CareerApplicationInput = z.infer<typeof careerApplicationSchema>;

export function isAllowedResume(file: File) {
  const name = file.name.toLowerCase();
  const hasExtension = CAREER_RESUME_EXTENSIONS.some((ext) => name.endsWith(ext));
  const hasType =
    !file.type || CAREER_RESUME_TYPES.includes(file.type as (typeof CAREER_RESUME_TYPES)[number]);
  return hasExtension && hasType && file.size > 0 && file.size <= CAREER_RESUME_MAX_BYTES;
}
