import { CardsInspector } from "../_cards-inspector";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CardDetailPage({ params }: Props) {
  const { id } = await params;
  return <CardsInspector initialOracleId={id} />;
}
