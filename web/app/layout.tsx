import type { Metadata, Viewport } from "next";
import { Saira } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const saira = Saira({ subsets: ["latin"], axes: ["wdth"], variable: "--saira" });

export const metadata: Metadata = {
  title: "The Insider",
  description:
    "Four traders, three companies, one collapse. One of you already knows which. A social deduction game on a Solana private rollup.",
};

export const viewport: Viewport = { themeColor: "#060a13" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={saira.variable}>
      <body>{children}</body>
    </html>
  );
}
