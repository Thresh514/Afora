import { HeartHandshake, Mail, Server, Sparkles, Wrench } from "lucide-react";

const SUPPORT_AREAS = [
  {
    title: "Platform",
    body: "Maintain and improve platform features",
    icon: Wrench,
    className: "bg-[#E8EDF3] text-[#24466F] dark:bg-[#303A46] dark:text-[#9CBCE1]",
    iconClassName: "bg-white/80 text-[#24466F] dark:bg-[#222427] dark:text-[#9CBCE1]",
  },
  {
    title: "New tools",
    body: "Develop new features and tools",
    icon: Sparkles,
    className: "bg-[#E7F3EE] text-[#0F766E] dark:bg-[#1E3330] dark:text-[#7DCFC0]",
    iconClassName: "bg-white/80 text-[#0F766E] dark:bg-[#222427] dark:text-[#7DCFC0]",
  },
  {
    title: "Support",
    body: "Provide better user support",
    icon: HeartHandshake,
    className: "bg-[#F8EDE3] text-[#B45309] dark:bg-[#3A2C22] dark:text-[#F0B27A]",
    iconClassName: "bg-white/80 text-[#B45309] dark:bg-[#222427] dark:text-[#F0B27A]",
  },
  {
    title: "Servers",
    body: "Expand server resources",
    icon: Server,
    className: "bg-[#F8E8EA] text-[#BE123C] dark:bg-[#3A2428] dark:text-[#F0A0B0]",
    iconClassName: "bg-white/80 text-[#BE123C] dark:bg-[#222427] dark:text-[#F0A0B0]",
  },
];

export default function FundUsPage() {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-5 py-6 md:overflow-hidden md:px-10 md:py-8">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col">
        <div className="shrink-0">
          <p className="text-sm font-medium text-brand">Afora · Support</p>
          <h1 className="font-app-display mt-3 text-4xl text-foreground md:text-5xl">
            Support Afora
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            Thank you for supporting the Afora project. Your donation helps student teams keep
            collaborating in one place.
          </p>
        </div>

        <div className="mt-8 grid shrink-0 grid-cols-1 gap-4 lg:grid-cols-2">
          {SUPPORT_AREAS.map((area) => {
            const Icon = area.icon;
            return (
              <div key={area.title} className={`rounded-2xl px-5 py-5 ${area.className}`}>
                <div className="flex items-start gap-4">
                  <span
                    className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full ${area.iconClassName}`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-app-display text-xl leading-tight">{area.title}</p>
                    <p className="mt-2 text-sm leading-6 opacity-80">{area.body}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex shrink-0 flex-col gap-5 rounded-2xl bg-[#E8EDF3] px-6 py-5 dark:bg-[#303A46] md:mt-auto md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-brand">
              <Mail className="size-5" />
              <p className="text-sm font-medium">Contact</p>
            </div>
            <p className="mt-2 text-lg font-medium text-foreground">Afora.connect@gmail.com</p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Donations currently go through email. Venmo and PayPal will come later.
            </p>
          </div>
          <a
            href="mailto:Afora.connect@gmail.com"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-brand px-6 text-sm font-medium text-brand-foreground transition hover:bg-brand/90"
          >
            Email Afora
          </a>
        </div>
      </div>
    </div>
  );
}
