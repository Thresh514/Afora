import type { Metadata } from "next";
import "./globals.css";
import { WorkspaceQueryProvider } from "@/components/providers/WorkspaceQueryProvider";
import { AuthProvider } from "@/lib/auth-client";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: "Afora",
  description: "Your next all-in-one team management app",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg" sizes="any" />
      </head>
      <body>
        <AuthProvider>
          <WorkspaceQueryProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="light"
              enableSystem={false}
              themes={["light", "dark"]}
            >
              {children}
              <Toaster position="top-center" />
              <Analytics />
            </ThemeProvider>
          </WorkspaceQueryProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
