import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "NMT — NITT Fest Marketing Team", template: "%s · NMT" },
  description: "Every Connection. Every Conversation. Every Sponsorship.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh">
        {children}
        <Toaster position="bottom-right" richColors closeButton mobileOffset={{ bottom: 96 }} toastOptions={{ className: "font-sans" }} />
      </body>
    </html>
  );
}
