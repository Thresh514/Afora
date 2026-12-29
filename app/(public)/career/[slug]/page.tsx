import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CareerJobPage from "@/components/CareerJob";
import { careerJobs, getCareerJob } from "@/lib/careers";

type CareerJobRouteProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return careerJobs.map((job) => ({ slug: job.slug }));
}

export async function generateMetadata({ params }: CareerJobRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const job = getCareerJob(slug);
  if (!job) {
    return { title: "Role not found · Afora" };
  }
  return {
    title: `${job.title} · Careers · Afora`,
    description: job.summary,
  };
}

export default async function CareerJobRoute({ params }: CareerJobRouteProps) {
  const { slug } = await params;
  const job = getCareerJob(slug);
  if (!job) notFound();
  return <CareerJobPage job={job} />;
}
