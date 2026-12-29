import Link from "next/link";
import PublicFooter from "@/components/PublicFooter";
import CareerApplicationForm from "@/components/CareerApplicationForm";
import type { CareerJob } from "@/lib/careers";

export default function CareerJobPage({ job }: { job: CareerJob }) {
  return (
    <main className="min-h-screen bg-gray-50/50">
      <section className="px-4 pt-28 pb-12 md:pt-32 md:pb-16">
        <div className="mx-auto max-w-6xl">
          <Link href="/career" className="text-sm font-medium text-afora hover:underline">
            ← All roles
          </Link>
          <div className="mt-8">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-afora/10 px-3 py-1 text-xs font-semibold text-afora">
                {job.team}
              </span>
              <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
                {job.type}
              </span>
            </div>
            <h1 className="font-serif text-4xl font-bold leading-tight text-gray-900 md:text-5xl">
              {job.title}
            </h1>
            <p className="mt-5 max-w-3xl text-lg leading-8 text-gray-600">{job.about}</p>
            <a
              href="#apply"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-afora px-5 py-3 text-sm font-semibold text-white transition hover:bg-afora-hover"
            >
              Apply for this role
            </a>
          </div>
        </div>
      </section>

      <section className="px-4 pb-20">
        <div className="mx-auto max-w-6xl space-y-8">
          <JobSection title="What you'll do" items={job.responsibilities} />
          <JobSection title="Ideal candidate" items={job.requirements} />
          <JobSection title="What you get" items={job.incentives} />
          <div className="rounded-2xl border border-gray-200 bg-white p-6 md:p-8">
            <h2 className="font-serif text-2xl font-bold text-gray-900">Compensation</h2>
            <p className="mt-4 text-base leading-7 text-gray-600">{job.compensation}</p>
          </div>
          <CareerApplicationForm job={job} />
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}

function JobSection({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 md:p-8">
      <h2 className="font-serif text-2xl font-bold text-gray-900">{title}</h2>
      <ul className="mt-5 space-y-3 text-base leading-7 text-gray-600">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-3">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-afora" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
