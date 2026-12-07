import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "NMT — NITT Fest Marketing Team", template: "%s · NMT" },
  description: "Every Connection. Every Conversation. Every Sponsorship.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f7f8fa", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        {children}
        <Toaster position="bottom-right" closeButton mobileOffset={{ bottom: 96 }} toastOptions={{ className: "font-sans" }} />
      </body>
    </html>
  );
}
