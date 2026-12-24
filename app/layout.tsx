import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeSync } from "@/components/ThemeSync";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f9fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f19" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "TempChat - Temporary Chat Rooms",
    template: "%s | TempChat",
  },
  description:
    "Create temporary chat rooms with file sharing. No account required. Chat instantly, share files up to 200 MB, and save what matters before the room expires.",
  keywords: [
    "chat",
    "temporary chat",
    "ephemeral messaging",
    "file sharing",
    "no signup",
    "anonymous chat",
  ],
  authors: [{ name: "TempChat" }],
  creator: "TempChat",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://tempchat.app",
    siteName: "TempChat",
    title: "TempChat - Temporary Chat Rooms",
    description: "Create temporary chat rooms with file sharing. No account required.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TempChat - Temporary Chat Rooms",
    description: "Create temporary chat rooms with file sharing. No account required.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      {
        url: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='24' fill='%234f46e5'/><path d='M28 34a8 8 0 0 1 8-8h28a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H45l-13 11v-11h-4a0 0 0 0 1 0 0V34z' fill='white'/></svg>",
        type: "image/svg+xml",
      },
    ],
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem("tempchat:settings");if(!raw)return;var s=JSON.parse(raw);var t=s&&s.theme;var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";}else if(t==="light"){document.documentElement.classList.remove("dark");document.documentElement.style.colorScheme="light";}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <ThemeSync />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
