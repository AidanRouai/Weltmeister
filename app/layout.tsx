import type { Metadata, Viewport } from "next";
import { Figtree, Limelight } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--body" });
const limelight = Limelight({ subsets: ["latin"], weight: "400", variable: "--sign" });
export const metadata: Metadata = { title: "Weltmeister", description: "Bet points on Formula 1 with your friends, as penguins.", appleWebApp: { capable: true, title: "Weltmeister", statusBarStyle: "default" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#8ed3ee", interactiveWidget: "resizes-content" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${figtree.variable} ${limelight.variable}`}><body>{children}</body></html>;
}
