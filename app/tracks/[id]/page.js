import { VideoPublicClient } from "@/components/VideoPublicClient.jsx";
import { getVideoById } from "@/lib/db/repositories";
import { videoThreadTarget } from "@/lib/commentProtocol/target";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const canonicalUrl = videoThreadTarget(id).id;
  try {
    const vid = await getVideoById(id);
    if (vid && (vid.is_public || vid.isPublic)) {
      const title = vid.title || "Track";
      const description =
        vid.description || "Listen and join the Comment Protocol discussion on ratemy.music";
      return {
        title,
        description,
        alternates: { canonical: canonicalUrl },
        openGraph: {
          title,
          description,
          url: canonicalUrl,
          type: "music.song",
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
        },
      };
    }
  } catch {
    // fall back to generic metadata
  }
  return {
    title: "Track",
    description: "Listen and comment on ratemy.music with Comment Protocol.",
    alternates: { canonical: canonicalUrl },
  };
}

export default async function TrackPublicPage({ params }) {
  const { id } = await params;
  return <VideoPublicClient videoId={id} />;
}
