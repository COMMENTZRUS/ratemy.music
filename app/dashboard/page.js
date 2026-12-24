import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Artist Studio Dashboard",
  description: "Upload tracks, manage review requests, cover art A/B tests, listener reviews, and USDC bounties.",
};

export default function DashboardPage() {
  return <DashboardClient />;
}
