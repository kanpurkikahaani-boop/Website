import type { Metadata, Viewport } from "next";
import { Noto_Nastaliq_Urdu, Noto_Sans_Devanagari, Noto_Serif_Devanagari, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Logo } from "@/components/layout/Logo";
import { SkipLink } from "@/components/layout/SkipLink";
import { TopBar } from "@/components/layout/TopBar";
import { DevaFontLoader } from "@/components/layout/DevaFontLoader";
import { MobilePlanFab } from "@/components/layout/MobilePlanFab";
import { AdminIsland } from "@/components/admin/AdminIsland";
import { Analytics } from "@/components/seo/Analytics";
import { site } from "@/data/site";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANG_BOOT_SCRIPT } from "@/i18n/config";
import { LanguagePopup } from "@/components/layout/LanguageSwitcher";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { SavedToast } from "@/components/saved/SavedToast";
import { LangUrlSync } from "@/i18n/LangUrlSync";
import { ContentTranslator } from "@/i18n/ContentTranslator";
import "./globals.css";

// Both are variable fonts: one file each covers every weight we use (fewer preloads → faster LCP).
const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const notoDeva = Noto_Serif_Devanagari({
  variable: "--font-noto-deva",
  subsets: ["devanagari"],
  weight: ["500", "600"],
  display: "swap",
  preload: false,
});

// Site languages (v12): Hindi/Bhojpuri UI text uses Noto Sans Devanagari, Urdu uses Noto Nastaliq Urdu.
// Not preloaded: they download only when a visitor picks one of those languages.
const notoSansDeva = Noto_Sans_Devanagari({
  variable: "--font-noto-sans-deva",
  subsets: ["devanagari"],
  display: "swap",
  preload: false,
});

const nastaliq = Noto_Nastaliq_Urdu({
  variable: "--font-nastaliq",
  subsets: ["arabic"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Kanpur Tourism Guide - Places to Visit, Food & Itineraries",
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.name }],
  keywords: [
    "Kanpur tourism",
    "things to do in Kanpur",
    "places to visit in Kanpur",
    "Kanpur street food",
    "weekend trips from Kanpur",
    "Uttar Pradesh travel guide",
  ],
  formatDetection: { telephone: false },
  // Blog feed on every page (pages using buildMetadata set it too).
  alternates: { types: { "application/rss+xml": [{ url: "/rss.xml", title: `${site.name} — Stories` }] } },
  // Google Search Console: paste the content value of Google's HTML-tag verification into
  // GOOGLE_SITE_VERIFICATION (see SETUP.md → Search Console). Nothing is output when it's unset.
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#1C1412",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // lang/dir are switched in the browser for Hindi, Bhojpuri and Urdu (see LANG_BOOT_SCRIPT), hence suppressHydrationWarning.
    <html lang="en-IN" dir="ltr" suppressHydrationWarning className={`${playfair.variable} ${jakarta.variable} ${notoDeva.variable} ${notoSansDeva.variable} ${nastaliq.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <LanguageProvider>
        <SkipLink />
        <TopBar />
        <Navbar logo={<Logo />} />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <Footer />
        <MobilePlanFab />
        <Analytics />
        <DevaFontLoader />
        <AdminIsland />
        <LanguagePopup />
        <ChatWidget />
        <SavedToast />
        <LangUrlSync />
        <ContentTranslator />
        </LanguageProvider>
      </body>
    </html>
  );
}
