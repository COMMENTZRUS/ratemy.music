import { redirect } from "next/navigation";

export default async function LegacyVideoRedirectPage({ params }) {
  const { id } = await params;
  redirect(`/tracks/${encodeURIComponent(id)}`);
}
