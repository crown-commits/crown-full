import type { Metadata } from "next";
import { Hanken_Grotesk, Noto_Serif_Display } from "next/font/google";
import "./globals.css";

const serif = Noto_Serif_Display({ subsets: ["latin"], axes: ["wdth"], variable: "--font-serif" });
const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-sans" });
export const metadata: Metadata = { title: "Crown Palace staff", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${serif.variable} ${sans.variable}`}>
      <body><a className="skip-link" href="#main">Skip to content</a>{children}</body>
    </html>
  );
}
