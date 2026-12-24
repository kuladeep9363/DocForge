export function BrandMark() {
  return <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
    <defs>
      <linearGradient id="brand-tile" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#8465e8"/><stop offset="1" stopColor="#5939b6"/>
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="34" height="34" rx="10" fill="url(#brand-tile)"/>
    <path d="M10 11h11l6 6v8H10z" fill="#aebeff"/>
    <path d="M8 8h12l7 7v9H8z" fill="#f5f7ff"/>
    <path d="M20 8v7h7" fill="#c3d0ff"/>
    <path d="M12 17h10m-10 4h7" stroke="#6748c3" strokeWidth="1.8" strokeLinecap="round"/>
  </svg>;
}

// Small format illustrations for the conversion shortcuts.
export function FormatArtwork({ from, to }: { from: string; to: string }) {
  return <svg className="format-art" viewBox="0 0 150 104" fill="none" aria-hidden="true">
    <g transform="translate(9 13) rotate(-12 29 38)">
      <rect x="2" y="4" width="54" height="75" rx="7" fill="currentColor" opacity=".12"/>
      <path d="M7 0h33l15 15v53a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7Z" fill="#fff" stroke="currentColor" strokeOpacity=".22"/>
      <path d="M40 0v11a4 4 0 0 0 4 4h11" fill="currentColor" fillOpacity=".13"/>
      <rect x="7" y="25" width="39" height="18" rx="4" fill="#c95b67"/>
      <text x="26.5" y="38" textAnchor="middle" fill="white" fontSize="10" fontWeight="700">{from}</text>
      <path d="M9 53h33M9 59h25" stroke="currentColor" strokeOpacity=".25" strokeWidth="2" strokeLinecap="round"/>
    </g>
    <g transform="translate(88 21) rotate(11 27 36)">
      <rect x="2" y="4" width="52" height="72" rx="7" fill="currentColor" opacity=".12"/>
      <path d="M7 0h31l15 15v50a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7Z" fill="#fff" stroke="currentColor" strokeOpacity=".22"/>
      <path d="M38 0v11a4 4 0 0 0 4 4h11" fill="currentColor" fillOpacity=".13"/>
      <rect x="7" y="24" width="38" height="18" rx="4" fill="currentColor"/>
      <text x="26" y="37" textAnchor="middle" fill="white" fontSize="9" fontWeight="700">{to}</text>
      <path d="M9 52h30M9 58h23" stroke="currentColor" strokeOpacity=".25" strokeWidth="2" strokeLinecap="round"/>
    </g>
    <circle cx="76" cy="53" r="12" fill="white" stroke="currentColor" strokeOpacity=".25"/>
    <path d="M71 51h10m-3-3 3 3-3 3m-2 3h-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

