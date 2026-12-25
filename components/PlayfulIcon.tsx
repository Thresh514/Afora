import { cn } from "@/lib/utils";

export type PlayfulIconName =
  | "home"
  | "tasks"
  | "mail"
  | "calendar"
  | "heart"
  | "urgent"
  | "settings"
  | "chest"
  | "group"
  | "team"
  | "sun"
  | "moon";

export default function PlayfulIcon({
  name,
  className,
}: {
  name: PlayfulIconName;
  className?: string;
}) {
  const elements = {
    home: (
      <>
        <path d="M5 13 16 4l11 9v13a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z" fill="#FFC76A" />
        <path
          d="M3 14 16 3l13 11"
          fill="none"
          stroke="#DE6859"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="13" y="19" width="7" height="10" rx="2" fill="#A66C43" />
        <rect x="8" y="15" width="5" height="5" rx="1.5" fill="#FFF0C2" />
      </>
    ),
    tasks: (
      <>
        <rect x="5" y="5" width="23" height="25" rx="5" fill="#68B7E4" />
        <rect x="8" y="9" width="17" height="18" rx="3" fill="#EAF8FF" />
        <rect x="11" y="2" width="11" height="7" rx="3.5" fill="#2488B6" />
        <path
          d="m11 16 2 2 4-5m-6 10 2 2 4-5"
          stroke="#3EA477"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path d="M19 16h3m-3 7h3" stroke="#9BCBE1" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    mail: (
      <>
        <rect x="3" y="7" width="26" height="21" rx="5" fill="#F6B65B" />
        <path d="m4 11 10 9a3 3 0 0 0 4 0l10-9" stroke="#E49A3E" strokeWidth="2" fill="none" />
        <path d="M4 9h24l-10 10a3 3 0 0 1-4 0Z" fill="#FFE3A4" />
        <path d="M5 26l8-7m14 7-8-7" stroke="#D98C38" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
    calendar: (
      <>
        <rect x="4" y="6" width="24" height="24" rx="5" fill="#A8C5F5" />
        <path d="M4 12h24V9a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3" fill="#568BD8" />
        <rect x="7" y="14" width="18" height="13" rx="2" fill="#F1F7FF" />
        <path d="M10 4v5m12-5v5" stroke="#345FAB" strokeWidth="3" strokeLinecap="round" />
        <rect x="11" y="17" width="4" height="4" rx="1" fill="#F2A74B" />
        <rect x="17" y="17" width="4" height="4" rx="1" fill="#78A5E0" />
        <rect x="11" y="23" width="4" height="2" rx="1" fill="#A8C5F5" />
      </>
    ),
    heart: (
      <>
        <path
          d="M16 28C9 23 3 18 3 11a7 7 0 0 1 13-4 7 7 0 0 1 13 4c0 7-6 12-13 17Z"
          fill="#E88494"
        />
        <path d="M8 11a4 4 0 0 1 4-4" stroke="#FFD4D9" strokeWidth="3" strokeLinecap="round" />
        <path
          d="M15 27c7-6 12-11 12-16"
          stroke="#C75A70"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
    urgent: (
      <>
        <path
          d="M6 9v11m20-11v11"
          stroke="#E8A04C"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path d="M16 5v15" stroke="#DE6859" strokeWidth="5" strokeLinecap="round" />
        <circle cx="6" cy="27" r="2.25" fill="#E8A04C" />
        <circle cx="16" cy="27" r="2.5" fill="#DE6859" />
        <circle cx="26" cy="27" r="2.25" fill="#E8A04C" />
      </>
    ),
    settings: (
      <>
        <path
          d="m13 3 6 0 1 4 4 2 4-1 3 5-3 3v4l3 3-3 5-4-1-4 2-1 3h-6l-1-3-4-2-4 1-3-5 3-3v-4l-3-3 3-5 4 1 4-2Z"
          fill="#A897DD"
          transform="translate(1 0) scale(.94)"
        />
        <circle cx="16" cy="16" r="8" fill="#7767B6" />
        <circle cx="16" cy="16" r="5" fill="#E7DFFD" />
      </>
    ),
    chest: (
      <>
        <path d="M4 12a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v5H4Z" fill="#F8BF53" />
        <rect x="4" y="15" width="24" height="14" rx="4" fill="#BD7C41" />
        <path
          d="M5 18h22M10 7v21m12-21v21"
          stroke="#F6C564"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="12" y="14" width="8" height="9" rx="2" fill="#FFE7A4" />
        <circle cx="16" cy="18" r="1.5" fill="#966030" />
        <path d="m27 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="#F2B23C" />
      </>
    ),
    group: (
      <>
        <circle cx="9" cy="11" r="5" fill="#79B5C5" />
        <circle cx="23" cy="11" r="5" fill="#A79AD6" />
        <rect x="2" y="17" width="14" height="12" rx="5" fill="#4294B0" />
        <rect x="16" y="17" width="14" height="12" rx="5" fill="#8E77C2" />
        <circle cx="16" cy="9" r="5" fill="#F7C77B" />
        <rect x="9" y="15" width="14" height="14" rx="5" fill="#E8A04C" />
      </>
    ),
    team: (
      <>
        <rect x="6" y="3" width="4" height="27" rx="2" fill="#6B8EAA" />
        <path d="M10 5h15l-5 7 5 7H10Z" fill="#5BB5A0" />
        <path d="M11 7h10" stroke="#ADE4D5" strokeWidth="2" strokeLinecap="round" />
        <rect x="3" y="27" width="14" height="3" rx="1.5" fill="#9DB6D0" />
      </>
    ),
    sun: (
      <>
        <g stroke="#F3B64D" strokeWidth="3" strokeLinecap="round">
          <path d="M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3M6 26l3-3M23 9l3-3" />
        </g>
        <circle cx="16" cy="16" r="9" fill="#FFD77C" />
        <circle cx="13" cy="15" r="1" fill="#946A36" />
        <circle cx="19" cy="15" r="1" fill="#946A36" />
        <path
          d="M13 19q3 3 6 0"
          stroke="#946A36"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
    moon: (
      <>
        <path d="M22 4a13 13 0 1 0 7 19A12 12 0 0 1 22 4Z" fill="#A79AD9" />
        <path d="m23 3 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill="#F1C66C" />
        <circle cx="11" cy="17" r="1" fill="#68559F" />
        <path
          d="M10 22q3-2 6 0"
          stroke="#68559F"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
    >
      {elements[name]}
    </svg>
  );
}
