import Link from "next/link";

export function Pagination({ page, pages, path, params = {} }: { page: number; pages: number; path: string; params?: Record<string, string | undefined> }) {
  if (pages <= 1) return null;
  const href = (nextPage: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
    search.set("page", String(nextPage));
    return `${path}?${search.toString()}`;
  };
  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 ? <Link href={href(page - 1)}>Previous</Link> : <span />}
      <span>Page {page} of {pages}</span>
      {page < pages ? <Link href={href(page + 1)}>Next</Link> : <span />}
    </nav>
  );
}
