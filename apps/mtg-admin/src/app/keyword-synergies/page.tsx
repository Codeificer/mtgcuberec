import type { Metadata } from "next";
import { KeywordSynergiesClient } from "./_keyword-synergies-client";

export const metadata: Metadata = {
  title: "Ability Synergies — MTG Admin",
};

export default function KeywordSynergiesPage() {
  return <KeywordSynergiesClient />;
}
