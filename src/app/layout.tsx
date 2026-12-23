import type { Metadata } from "next";
import type { ReactNode } from "react";
import ServiceWorkerRegistration from "./service-worker-registration";
import OfflineStatus from "./offline-status";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "SMART BOUTIQUE — LA GRÂCE SHOP",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SMART BOUTIQUE", statusBarStyle: "default" },
  title: "SMART BOUTIQUE | LA GRÂCE SHOP",
  description: "Gestion commerciale de LA GRÂCE SHOP à Lomé.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${manrope.variable}`}>
      <body><ServiceWorkerRegistration /><OfflineStatus />{children}</body>
    </html>
  );
}
