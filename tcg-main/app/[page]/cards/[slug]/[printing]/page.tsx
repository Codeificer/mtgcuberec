import { CardDetailPage } from "@/components/card-detail-page";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { slug: string } }) {
  const name = params.slug.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
  return { title: `${name} Printing`, description: `Exact printing details and internal TCGRec seller offers for ${name}.` };
}

export default function PrintingPage({ params }: { params: { page: string; slug: string; printing: string } }) {
  return <CardDetailPage gameSlug={params.page} slug={params.slug} printingId={params.printing} />;
}
