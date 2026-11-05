import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PersonaLandingPage } from "@/components/persona-landing-page";
import { getPersonaLanding, PERSONA_LANDINGS } from "@/lib/persona-landings";

export function generateStaticParams() {
  return PERSONA_LANDINGS.map(({ slug }) => ({ persona: slug }));
}

export function generateMetadata({
  params,
}: {
  params: { persona: string };
}): Metadata {
  const landing = getPersonaLanding(params.persona);
  if (!landing) return { title: "TCGRec" };
  return {
    title: `${landing.eyebrow.replace("For ", "")} | TCGRec`,
    description: landing.description,
    alternates: { canonical: `/for/${landing.slug}` },
  };
}

export default function PersonaPage({
  params,
}: {
  params: { persona: string };
}) {
  const landing = getPersonaLanding(params.persona);
  if (!landing) notFound();
  return <PersonaLandingPage landing={landing} />;
}
