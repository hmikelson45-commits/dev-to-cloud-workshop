import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/ui/app-shell";

const geist = Geist({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Expert Assistant",
  description: "Personal Workspace built during Zero to Hero Day 1",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={geist.className}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}