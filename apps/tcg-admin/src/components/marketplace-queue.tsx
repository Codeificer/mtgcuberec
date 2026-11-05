import Link from "next/link";
import { Search } from "lucide-react";
import { marketplaceAdminAction } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";

export function MarketplaceFilters({
  action,
  query,
  status,
  statuses,
  placeholder,
}: {
  action: string;
  query: string;
  status: string;
  statuses: readonly string[];
  placeholder: string;
}) {
  return (
    <form action={action} className="marketplace-filters">
      <label className="marketplace-filters__search">
        <span>Search</span>
        <span>
          <Search />
          <input
            name="q"
            defaultValue={query}
            maxLength={120}
            placeholder={placeholder}
          />
        </span>
      </label>
      <label>
        <span>Status</span>
        <select name="status" defaultValue={status}>
          {statuses.map((item) => (
            <option value={item} key={item}>
              {item.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </label>
      <button className="button">Apply filters</button>
      {(query || status !== "ALL") && (
        <Link className="button button--secondary" href={action}>
          Clear
        </Link>
      )}
    </form>
  );
}

export function MarketplaceAction({
  resource,
  id,
  action,
  label,
  danger = false,
}: {
  resource: string;
  id: string;
  action: string;
  label: string;
  danger?: boolean;
}) {
  return (
    <form action={marketplaceAdminAction} className="marketplace-action">
      <input type="hidden" name="resource" value={resource} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <input
        name="reason"
        minLength={3}
        maxLength={1000}
        aria-label={`Reason to ${label.toLowerCase()}`}
        placeholder="Required reason"
        required
      />
      <ConfirmButton
        className={`button button--small${danger ? " button--danger" : ""}`}
        message={`${label}?`}
      >
        {label}
      </ConfirmButton>
    </form>
  );
}

export function QueueMeta({
  count,
  label,
  unavailable = false,
}: {
  count: number;
  label: string;
  unavailable?: boolean;
}) {
  if (unavailable)
    return (
      <div className="alert alert--error">
        Marketplace data is temporarily unavailable. Try this queue again
        shortly.
      </div>
    );
  return (
    <div className="panel__meta">
      {count.toLocaleString()} matching {label}
      {count === 1 ? "" : "s"}
    </div>
  );
}

export function QueueEmpty({ children }: { children: React.ReactNode }) {
  return <div className="empty-state">{children}</div>;
}
