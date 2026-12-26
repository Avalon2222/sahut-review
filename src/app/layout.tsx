import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

const display = localFont({ src: "../fonts/fraunces.woff2", variable: "--font-display", weight: "100 900", display: "swap" });
const sans = localFont({ src: "../fonts/geist.woff2", variable: "--font-sans", weight: "100 900", display: "swap" });
const mono = localFont({ src: "../fonts/geist-mono.woff2", variable: "--font-mono", weight: "100 900", display: "swap" });

const url = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
const title = "Sahut · Asisten AI balas ulasan Maps untuk restoran";
const description =
  "Demo asisten yang membalas ulasan Maps dengan suara pemilik, menahan ulasan berisiko, dan mengirim ringkasan keluhan pelanggan tiap minggu ke WhatsApp. Proyek konsep, restorannya fiktif.";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title,
  description,
  applicationName: "Sahut",
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Sahut", title, description, url: "/", locale: "id_ID", alternateLocale: ["en_US"], images: [{ url: "/og.png", width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
  // Demo untuk bisnis fiktif, jadi tidak perlu muncul di mesin pencari.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f6f1e4", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${display.variable} ${sans.variable} ${mono.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
