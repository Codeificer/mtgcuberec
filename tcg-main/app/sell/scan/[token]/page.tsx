import type { Metadata } from "next";
import CardScanCapture from "@/components/card-scan-capture";

export const metadata: Metadata = {
  title: "Scan your card",
  referrer: "no-referrer",
  robots: { index: false, follow: false, nocache: true },
};
export const dynamic = "force-dynamic";

export default function PhoneCardScanPage({ params }: { params: { token: string } }) {
  return <CardScanCapture token={params.token} />;
}
