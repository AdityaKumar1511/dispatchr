import type { Metadata } from "next";
import { Antonio, Instrument_Serif, Martian_Mono } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { DraftingBackground } from "@/components/drafting-background";
import "./globals.css";

const display = Antonio({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const sans = localFont({
  src: [
    {
      path: "./fonts/Switzer-Variable.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "./fonts/Switzer-VariableItalic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-sans",
  display: "swap",
});

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const mono = Martian_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Dispatchr // Control Plane",
  description:
    "Self-hosted, Resend-compatible email infrastructure. Bring your own SES or SMTP.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${display.variable} ${sans.variable} ${serif.variable} ${mono.variable}`}
    >
      <body className="bg-[#020202] text-[#eee3d1] antialiased">
        <DraftingBackground />
        <div className="relative z-10 min-h-screen">{children}</div>
      </body>
    </html>
  );
}
