import { Inter } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/AppProviders";
import { FtdpAnalytics } from "@/components/FtdpAnalytics";
import { SunsetSoundscapeBg } from "@/components/SunsetSoundscapeBg";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f26b5b",
};

export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_RMM_PUBLIC_ORIGIN ||
      process.env.NEXT_PUBLIC_RMV_PUBLIC_ORIGIN ||
      "https://ratemy.music",
  ),
  alternates: {
    canonical: "./",
  },
  title: {
    default: "ratemy.music — Test tracks before you release",
    template: "%s · ratemy.music",
  },
  description:
    "Pre-release music feedback marketplace. Upload a demo or mix, set ETH or Solana USDC listener bounties, and publish a shareable link with Comment Protocol comments.",
  icons: {
    icon: [{ url: "/favicon.svg?v=1", type: "image/svg+xml" }],
    shortcut: "/favicon.svg?v=1",
  },
  openGraph: {
    title: "ratemy.music — Test tracks before you release",
    description:
      "Upload demos, mixes, or YouTube Music links, set ETH or Solana USDC listener bounties, and share a link with embedded Comment Protocol feedback.",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <SunsetSoundscapeBg />
        <AppProviders>{children}</AppProviders>
        <FtdpAnalytics namespace="ratemy.music" />
      </body>
    </html>
  );
}
