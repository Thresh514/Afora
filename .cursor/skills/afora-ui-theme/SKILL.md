---
name: afora-ui-theme
description: Apply or finish Afora's approved minimalist Light and Dark themes across its existing authenticated team collaboration pages, preserving original Dashboard layouts, component structure, data, and interactions. Use for Afora frontend restyling, remaining-page migration, and visual QA.
---

# Afora UI theme

Afora is currently a team collaboration product. The talent retention and allocation positioning belongs to its marketing. Apply the approved visual identity to the actual existing product and preserve its design structure and functionality.

## Scope

- Restyle the authenticated workspace, including Home, Organization, Project, Stage, Task, My Tasks, Leaderboard, Notifications, Settings, and their shared dialogs, menus, and controls, as requested.
- Keep existing page hierarchy, content, navigation, dimensions, card/table layouts, responsive behavior, business logic, and data sources. Change colors, typography, visual borders, shadows, and overly decorative gradient effects where needed. Preserve custom cover images and uploaded assets.
- Keep the public Landing Page, Pricing and Login designs and original public brand assets unless the user specifically expands scope.
- Backend migration is independent work. Preserve auth, permissions, production routes, and data access.

## Approved visual system

The source of truth is the workspace theme in `app/globals.css`, `tailwind.config.ts`, and `app/(app)/layout.tsx`. Read them before adding or changing tokens. The root palette is scoped to `:root:has(.afora-workspace)`, with a separate dark override, so Radix portals inherit the palette while public routes keep their original theme.

| Role | Light | Dark |
| --- | --- | --- |
| Workspace canvas | #F7F6F3 | #17191B |
| Cards and header | #FFFFFF | #222427 |
| Sidebar | #FAF9F7 | #1A1C1F |
| Muted surfaces and default banners | #F3F2EF | #282A2D |
| Main text and primary button | #191B1E | #EDECE9 |
| Secondary text | #6B6D72 | #A8AAAE |
| Border | #E5E3DF | #383A3D |
| Brand accent | #24466F | #9CBCE1 |
| Sidebar selection tint | #E8EDF3 | #303A46 |

Use neutral surfaces for the overwhelming majority of the UI. A small blue accent indicates the current selection, links, focus, relevant metrics, or matching/AI signals. Use black or near-white primary buttons with the paired `primary-foreground`. Green, amber, and red remain meaningful for success, warning, danger, overdue status, and comparable data. Do not turn large banners, cards, or entire pages blue. Avoid purple brand accents, rainbow gradients, glossy glows, or decorative animations; keep useful status feedback.

Typography: retain the current system sans-serif for ordinary copy, labels, navigation, tables, buttons, and forms. Use the existing local Geist variable font (`app/fonts/GeistVF.woff`) through `font-app-display` for selected main page, group/project, task and prominent metric headings (roughly weight 650 and tracking -0.035em). Keep their existing font sizes and line breaks unless a fix is needed for clipping. Preserve monospace for codes and tabular numbers where appropriate. Use the existing logo geometry: `WorkspaceLogo` uses light/dark workspace assets; the public logo stays intact.

### Flat surfaces and controls

- Separate sections with spacing and neutral surface color first. Give a card, panel, or group at most one thin border when it needs a boundary. Inside it, use spacing, a divider, or a muted fill instead of repeating a bordered box around each nested section. Keep borders on controls and drop targets when they communicate affordance.
- Use a solid fill for primary buttons, one thin border for outline buttons, and no visible border for ghost buttons. Cards and controls have no decorative shadow, glow, or ring in either mode, even on hover. Use color for hover and a tint for selections. Keep a single visible keyboard-focus indicator and preserve meaningful status cues; a status border replaces the neutral border rather than adding another layer.
- Dialogs, floating menus, popovers, and drag previews may use one soft neutral shadow for separation. Avoid colored or stacked shadows. Check the shared primitives first so local fixes are not overridden in dark mode or in portals. Keep public routes on their existing styles.

## Implementation

1. Inspect the current requested route, its actual components, shared UI primitives, and working-tree changes. In the Afora repo, routes are under `app/(app)/`, and feature components are under `components/`. The user has approved the visual direction for the whole authenticated app; follow the scope of the current task.
2. Reuse semantic Tailwind classes such as `bg-background`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary text-primary-foreground`, `bg-brand/10 text-brand`. Preserve status colors with readable light and dark variants. Reuse existing components and theme toggles. Avoid broad global CSS changes that leak into Landing Page.
3. Convert hardcoded brand purple/indigo, gradients, and large colorful headers into neutral card or muted surfaces. Update dependent text, icons, inputs, and states together. Keep the original geometry and content; apply the flat-surface rules to both parent and child components so their boundaries do not stack.
4. Check every concrete page and its modal, empty, loading, selected, hover, and disabled states in both modes. Verify computed styles for ordinary buttons and selected tabs (no decorative `box-shadow`), keyboard-focus visibility, and portalled layers. Check text contrast, chart labels/tooltips, and user artwork. If a component already matches, leave its styling alone.
5. Run type checks and production build after the changes. Inspect the real page rendered from its normal component tree and test the existing theme switch. Verify public routes retain their theme. Report coverage accurately, listing any requested page whose real rendering could not be verified.

## Local visual preview during backend migration

`app/preview/page.tsx` is a development-only entry, and `components/WorkspacePreview.tsx` currently contains illustrative sample screens. They are not proof that the real corresponding routes have been restyled. The actual product components and routes are the source of truth.

When OAuth or the database blocks live inspection, prefer a development-only preview using deterministic fixtures and extracted/reused presentational components from the *actual* page. Render the same page structure, tabs, tables, dialogs and state with fixture data. Avoid substituting a simplified invented Dashboard for an existing screen. Keep preview controls local, non-mutating, and disconnected from real data and scheduled jobs. Preserve the production authentication boundary; never mint a fake session, bypass middleware, or connect mock identities to real backend mutations. If login is available, verify through the normal app route.

## Useful route/component map

- Shell/theme: `app/(app)/layout.tsx`, `components/Header.tsx`, `components/MySidebar.tsx`, `components/ThemeToggle.tsx`, `components/WorkspaceLogo.tsx`.
- Home: `app/(app)/home/page.tsx`, `components/SignedInLanding.tsx`, `components/HomePageCard.tsx`.
- Organization: `app/(app)/org/[id]/page.tsx`, `components/OrganizationPage.tsx`, `components/OrgHeader.tsx`, `components/ProjTab.tsx`, `components/ProjectCard.tsx`, people and member management.
- Project: nested `proj/[projId]/page.tsx`, `components/ProjectPage.tsx`, matching/analysis and create/edit dialogs.
- Stage and Task: nested `stage/[stageId]/page.tsx` and `task/[taskId]/page.tsx`, `components/TaskManagement.tsx`, `components/TaskMainContent.tsx`, `components/SubmissionCard.tsx`, `components/TaskPool.tsx`, bounty board.
- Other authenticated routes: `my-tasks`, `notifications`, `setting`, nested `leaderboard`. Discover their actual components in the current checkout.

This map is a starting point, not a claim of completed coverage. Check current files and verify each requested view.
