import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export const metadata = {
  title: {
    default: "RoadGuard AI — AI-Powered Municipal Road Intelligence",
    template: "%s | RoadGuard AI",
  },
  description:
    "AI-powered road monitoring for smarter, safer cities. Detect potholes, track complaints, and manage repairs.",
};

// Runs BEFORE the page paints, so a saved dark theme never flashes white.
// It must stay in sync with the logic in ThemeProvider.
const themeScript = `
(function () {
  try {
    var saved = localStorage.getItem("roadguard-theme") || "system";
    var dark = saved === "dark" ||
      (saved === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning: the script above changes <html class> before React loads
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${inter.variable} ${jetbrains.variable}`}>
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
