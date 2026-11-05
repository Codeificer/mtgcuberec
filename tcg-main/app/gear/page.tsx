import { permanentRedirect } from "next/navigation";

export default function LegacyGearPage() {
  permanentRedirect("/shop?category=accessories");
}
