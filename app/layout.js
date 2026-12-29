import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { AppProviders } from "@/components/AppProviders";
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
  const ftdpDeploymentId =
    process.env.NEXT_PUBLIC_FTDP_DEPLOYMENT_ID || "0x4fd1c143a7f75d85ee03f002f2fd8ea7582f4b2efa7d769cc848b5175c35f901";
  const ftdpSolanaWallet =
    process.env.NEXT_PUBLIC_FTDP_SOLANA_WALLET || "dga7yi2pqYoMghGa21GrikdGiHNXZirx9gKSHfGRFmr";

  return (
    <html lang="en" className={inter.variable}>
      <body>
        <SunsetSoundscapeBg />
        <AppProviders>{children}</AppProviders>
        <Script
          src="https://fairtradedata.org/sdk/ftdp-snippet.js"
          strategy="afterInteractive"
        />
        <Script id="ftdp-init" strategy="afterInteractive">{`
          (function initFtdp() {
            var config = {
              endpoint: "https://ftdp-node-production.up.railway.app",
              deploymentId: ${JSON.stringify(ftdpDeploymentId)},
              namespace: "ratemy.music",
              consentFlags: "11",
              payoutRail: "solana-usdc",
              contributorSolanaWallet: ${JSON.stringify(ftdpSolanaWallet)},
              autoCapture: { pageViews: true, clicks: true, scrollDepth: true, forms: true, cookies: true, ecommerce: true },
              compliance: {
                plan: "free-community",
                policyVersion: "2026-04",
                jurisdiction: "AUTO",
                defaultListSlug: "default-contacts"
              }
            };
            var initialized = false;
            function boot() {
              if (initialized) return true;
              if (window.FTDP && typeof window.FTDP.init === "function") {
                initialized = true;
                window.FTDP.init(config);
                return true;
              }
              return false;
            }
            if (boot()) return;
            var sdkScript = document.querySelector('script[src="https://fairtradedata.org/sdk/ftdp-snippet.js"]');
            if (sdkScript) {
              sdkScript.addEventListener("load", boot, { once: true });
            }
            var attempts = 0;
            var timer = setInterval(function () {
              attempts += 1;
              if (boot() || attempts >= 50) {
                clearInterval(timer);
              }
            }, 200);
          })();
        `}</Script>
      </body>
    </html>
  );
}
