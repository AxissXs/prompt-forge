/**
 * PromptForge logo mark: an anvil-flame glyph in the brand gradient.
 * Inline SVG (no asset fetch), used in the header, footers, shared view,
 * and auth modal so branding stays consistent everywhere.
 */
export function Logo({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="PromptForge logo"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id="pf-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b7deff" />
          <stop offset="1" stopColor="#ffb8f2" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#pf-logo-g)" />
      {/* anvil */}
      <path
        d="M14 26h36l-4 6H36v6h10l-3 8H21l-3-8h10v-6H18l-4-6z"
        fill="#142132"
      />
      {/* flame / spark above the anvil */}
      <path
        d="M32 8c2 4 6 6 6 10a6 6 0 1 1-12 0c0-4 4-6 6-10z"
        fill="#142132"
      />
    </svg>
  );
}
