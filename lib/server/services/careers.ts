import "server-only";
import { and, eq } from "drizzle-orm";
import { careerApplications } from "@/database/postgres/drizzle-schema";
import { getNeonDb } from "@/lib/neon/db";
import { newUploadKey, storeFile } from "@/lib/neon/files";
import {
  CAREER_RESUME_MAX_BYTES,
  careerApplicationSchema,
  isAllowedResume,
} from "@/lib/career-application";
import { getCareerJob } from "@/lib/careers";
import { ServiceError } from "@/lib/server/errors";

function readText(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export async function submitCareerApplication(form: FormData) {
  const parsed = careerApplicationSchema.safeParse({
    jobSlug: readText(form, "jobSlug"),
    fullName: readText(form, "fullName"),
    email: readText(form, "email"),
    phone: readText(form, "phone"),
    affiliation: readText(form, "affiliation"),
    portfolioUrl: readText(form, "portfolioUrl"),
    linkedinUrl: readText(form, "linkedinUrl"),
    otherLinks: readText(form, "otherLinks"),
    note: readText(form, "note"),
    website: readText(form, "website"),
  });

  if (!parsed.success) {
    throw new ServiceError(parsed.error.issues[0]?.message || "Check the form and try again", 400);
  }

  if (parsed.data.website) {
    return { ok: true };
  }

  const job = getCareerJob(parsed.data.jobSlug);
  if (!job) throw new ServiceError("This role is no longer open", 404);

  const email = parsed.data.email.toLowerCase();
  const existing = await getNeonDb().query.careerApplications.findFirst({
    where: and(eq(careerApplications.jobSlug, job.slug), eq(careerApplications.email, email)),
    columns: { id: true },
  });
  if (existing) throw new ServiceError("You already applied for this role with this email", 409);

  const resume = form.get("resume");
  let resumeObjectId: string | undefined;
  let resumeFilename: string | undefined;

  if (resume instanceof File && resume.size > 0) {
    if (!isAllowedResume(resume) || resume.size > CAREER_RESUME_MAX_BYTES) {
      throw new ServiceError("Resume must be a PDF or Word file, 10 MB or smaller", 400);
    }
    const bytes = Buffer.from(await resume.arrayBuffer());
    const stored = await storeFile(
      newUploadKey(`careerApplications/${job.slug}`, resume.name),
      bytes,
      resume.type || "application/octet-stream"
    );
    resumeObjectId = stored.id;
    resumeFilename = resume.name;
  }

  await getNeonDb().insert(careerApplications).values({
    jobSlug: job.slug,
    fullName: parsed.data.fullName,
    email,
    phone: parsed.data.phone,
    affiliation: parsed.data.affiliation,
    portfolioUrl: parsed.data.portfolioUrl,
    linkedinUrl: parsed.data.linkedinUrl,
    otherLinks: parsed.data.otherLinks,
    note: parsed.data.note,
    resumeObjectId,
    resumeFilename,
  });

  return { ok: true };
}
