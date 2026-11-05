export function StatusPill({ value }: { value: string }) {
  const normalized = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return <span className={`status-pill status-pill--${normalized}`}>{value.replace(/_/g, " ")}</span>;
}
