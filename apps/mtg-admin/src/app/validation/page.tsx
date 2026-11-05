import { TRAINING_SETS } from "@/lib/training-sets";
import { ValidationPageClient } from "./_validation-client";

export default function ValidationPage() {
  return <ValidationPageClient trainingSets={TRAINING_SETS} />;
}
