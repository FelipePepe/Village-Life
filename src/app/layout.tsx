import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { AuthButton } from "@/components/AuthButton";
import { VillageTopBar } from "@/components/village/VillageTopBar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Village Life — Generative Agent Simulation",
  description: "Medieval villagers living in an 8-bit village, powered by LLMs. Inspired by Park et al. 2023.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full flex flex-col overflow-hidden bg-slate-950">
        <Providers>
          {/* Top bar */}
          <header className="shrink-0 flex flex-wrap items-center gap-2 px-3 py-2 bg-slate-900 border-b border-slate-800 z-50 md:grid md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-3">
            <span className="text-xs font-mono font-bold text-slate-300 tracking-widest shrink-0">
              🏘️ <span className="hidden sm:inline">VILLAGE </span>LIFE
            </span>
            <div className="ml-auto min-w-0 flex justify-end md:order-3 md:ml-0 md:justify-self-end">
              <AuthButton />
            </div>
            <div className="order-3 w-full min-w-0 md:order-2 md:w-auto md:flex md:justify-center">
              <VillageTopBar compact variant="header" />
            </div>
          </header>
          {/* Main content */}
          <main className="flex-1 min-h-0 flex flex-col">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
