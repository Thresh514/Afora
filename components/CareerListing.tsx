import Link from "next/link";
import PublicFooter from "@/components/PublicFooter";
import { careerJobs } from "@/lib/careers";

export default function CareerListing() {
  return (
    <main className="min-h-screen bg-gray-50/50">
      <section className="px-4 pt-28 pb-20 md:pt-32 md:pb-24">
        <div className="mx-auto max-w-6xl">
          <h1 className="font-serif text-4xl font-bold text-gray-900 md:text-5xl">Careers</h1>
          <p className="mt-3 text-base text-gray-600 md:text-lg">Open roles at Afora.</p>

          <div className="mt-10 space-y-4">
            {careerJobs.map((job) => (
              <Link
                key={job.slug}
                href={`/career/${job.slug}`}
                className="group block rounded-2xl border border-gray-200 bg-white p-6 transition hover:border-afora/40 hover:shadow-lg md:p-8"
              >
                <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-afora/10 px-3 py-1 text-xs font-semibold text-afora">
                        {job.team}
                      </span>
                      <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
                        {job.type}
                      </span>
                    </div>
                    <h2 className="font-serif text-2xl font-bold text-gray-900 md:text-3xl">
                      {job.title}
                    </h2>
                    <p className="mt-3 max-w-2xl text-base leading-7 text-gray-600">{job.summary}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-afora">
                    View role
                    <span aria-hidden className="transition group-hover:translate-x-1">
                      →
                    </span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}
