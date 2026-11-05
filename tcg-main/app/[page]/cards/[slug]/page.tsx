import { CardDetailPage } from "@/components/card-detail-page";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { slug: string } }) {
  const name = params.slug.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
  return { title: name, description: `Review printings, catalog details, reference prices, and live TCGRec seller offers for ${name}.` };
}

export default function GameCardPage({ params }: { params: { page: string; slug: string } }) {
  return <CardDetailPage gameSlug={params.page} slug={params.slug} />;
}
