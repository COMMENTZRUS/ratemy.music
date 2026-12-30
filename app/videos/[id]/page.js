import { redirect } from "next/navigation";

export default async function LegacyVideoRedirectPage({ params, searchParams }) {
  const { id } = await params;
  const resolvedSearch = (await searchParams) || {};
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(resolvedSearch)) {
    if (Array.isArray(val)) {
      for (const item of val) {
        if (item != null) qs.append(key, String(item));
      }
    } else if (val != null) {
      qs.set(key, String(val));
    }
  }
  const query = qs.toString();
  redirect(`/tracks/${encodeURIComponent(id)}${query ? `?${query}` : ""}`);
}
