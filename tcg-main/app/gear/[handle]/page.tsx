import { permanentRedirect } from "next/navigation";

export default function LegacyGearProductPage({ params }: { params: { handle: string } }) {
  permanentRedirect(`/shop/products/${encodeURIComponent(params.handle)}`);
}
