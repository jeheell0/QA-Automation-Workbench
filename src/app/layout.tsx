import type { Metadata, Viewport } from "next";
import {
  THEME_INIT_SCRIPT,
  ThemeProvider,
} from "@/components/theme/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthSessionProvider } from "@/features/auth/auth-context";
import { getPublicAppConfig } from "@/lib/env";
import "./globals.css";

const { appName } = getPublicAppConfig();

export const metadata: Metadata = {
  title: {
    default: appName,
    template: `%s | ${appName}`,
  },
  description:
    "QA Automation Workbench for managing test workbooks, reviewing execution history, and preparing Playwright browser UI tests.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#071714" },
    { media: "(prefers-color-scheme: light)", color: "#F5F8F6" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[var(--bg-midnight)] text-[var(--text-primary)] antialiased transition-colors duration-150">
        <ThemeProvider>
          <AuthSessionProvider>
            <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          </AuthSessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
