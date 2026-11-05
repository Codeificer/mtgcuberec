import Link from 'next/link';

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="TCGRec home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="logo__image"
        src="/images/tcgrec_logo_4_cards_diamond_NE_stretched.svg"
        alt="TCGRec"
      />
    </Link>
  );
}
