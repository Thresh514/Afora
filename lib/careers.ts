export type CareerJob = {
  slug: string;
  title: string;
  team: string;
  type: string;
  summary: string;
  about: string;
  responsibilities: string[];
  requirements: string[];
  incentives: string[];
  compensation: string;
};

export const careerJobs: CareerJob[] = [
  {
    slug: "marketing",
    title: "Sales & UGC Content Creator",
    team: "Marketing",
    type: "Internship",
    summary:
      "Publish short-form video and help Afora grow through UGC, sales, and public storytelling.",
    about:
      "Afora is hiring a Marketing / Sales intern to publish short-form video and recruit through content, sales, and PR. You will help more teams discover an AI-driven talent matching platform built to improve internal mobility and reduce attrition.",
    responsibilities: [
      "Publish short-form videos that introduce Afora and the future of work.",
      "Create UGC content that feels native to the platforms students and teams already use.",
      "Support sales conversations, outreach, and follow-up with potential users and partners.",
      "Help shape how Afora shows up in public, from clips and captions to first conversations.",
    ],
    requirements: [
      "A marketing portfolio that shows how you think, write, or ship creative work.",
      "UGC content creation experience, including short-form video.",
      "Sales or PR experience, even if it came from campus, community, or freelance work.",
    ],
    incentives: [
      "Hands-on experience shipping public marketing and sales work.",
      "Equity in an early team building the future of work.",
      "Mentorship from people already working on product, growth, and partnerships.",
      "A professional network across teams, campuses, and operators.",
      "Strong performers may be promoted to Marketing Lead or Sales Lead.",
    ],
    compensation:
      "This role is commission or equity based. Compensation details, including commission structure, are discussed in the interview.",
  },
];

export function getCareerJob(slug: string) {
  return careerJobs.find((job) => job.slug === slug);
}
