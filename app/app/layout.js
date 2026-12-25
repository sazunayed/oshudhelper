import { Fraunces } from "next/font/google";
import "@/styles/01-base.css";
import "@/styles/02-features.css";
import "@/styles/03-premium-pass.css";
import "@/styles/04-professional-pass.css";
import "@/styles/05-minimal-pass.css";
import "@/styles/06-home-bar-and-nav.css";
import "@/styles/07-latest-fixes.css";
import "@/styles/08-splash.css";
import "@/styles/09-drawer-auth.css";
import "@/styles/10-app-shell.css";
import "@/styles/11-screens.css";
import SplashScreen from "@/components/layout/SplashScreen";

const display = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

export const metadata = {
  title: "Oshudh — Read your prescription",
  description:
    "Snap a photo of a handwritten prescription. Get a clean medicine list, dose schedule, and plain-language explanations.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "Oshudh", statusBarStyle: "default" },
};

export const viewport = { themeColor: "#1e5b3f" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={display.variable}>
      <head>
        <meta name="google-site-verification" content="vfhJtQno49ZKVOYaHrMhe9iaQ-y8eu8-FsjHtva1QK4" />
        <script defer src="/_vercel/insights/script.js"></script>
      </head>
      <body>
        <SplashScreen />
        {children}
      </body>
    </html>
  );
}
