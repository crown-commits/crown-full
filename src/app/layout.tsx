import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Noto_Serif_Display } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";
import Cursor from "@/components/Cursor";
import SmoothScroll from "@/components/SmoothScroll";
import { site } from "@/content/site";

const serif = Noto_Serif_Display({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-serif",
  display: "swap",
});

const sans = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_SITE_URL || site.url),
  title: {
    default: "Crown Palace, Sagar",
    template: "%s | Crown Palace, Sagar",
  },
  description: site.description,
  openGraph: {
    title: "Crown Palace, Sagar",
    description: site.description,
    images: ["/images/hero-lobby.jpg"],
    locale: "en_IN",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#14221f",
};

// Runs before paint so motion-only states never flash: marks JS as available,
// records reduced motion, and skips the loader after the first visit in a session.
const INIT = `(function(){var d=document.documentElement;d.classList.add('js');if(matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('rm');try{if(sessionStorage.getItem('cp-seen'))d.classList.add('cp-seen')}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${serif.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INIT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SmoothScroll />
        <Cursor />
        {children}
      </body>
    </html>
  );
}
