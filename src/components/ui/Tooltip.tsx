import type { ReactNode } from "react";

/**
 * Lightweight CSS tooltip: opens on hover and on keyboard focus
 * (the trigger is a focusable button, so tap/keyboard work too).
 * `guide` renders a "Learn more" link to the Guide (#/guide/<slug>)
 * without leaving the builder — hash routing keeps form state intact.
 */
export function Tooltip({ text, guide, children }: { text: string; guide?: string; children?: ReactNode }) {
  return (
    <span className="group/tooltip relative inline-flex align-middle">
      <button
        type="button"
        aria-label={text}
        className="inline-flex h-[16px] w-[16px] items-center justify-center rounded-full border border-white/20 text-[10px] leading-none text-[#9db4dd] transition hover:border-white/50 hover:text-white focus:outline-none focus:ring-1 focus:ring-sky-300"
      >
        ?
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-[240px] -translate-x-1/2 rounded-[12px] border border-white/15 bg-[#0d1526]/95 p-3 text-left opacity-0 shadow-2xl backdrop-blur transition-opacity duration-150 group-hover/tooltip:pointer-events-auto group-hover/tooltip:opacity-100 group-focus-within/tooltip:pointer-events-auto group-focus-within/tooltip:opacity-100"
      >
        <span className="block text-[11.5px] leading-relaxed text-[#c9d9f5]">{text}</span>
        {guide && (
          <a
            href={`#/guide/${guide}`}
            className="mt-2 inline-block text-[11px] font-[600] text-[#8ecbff] hover:underline"
          >
            Learn more in the Guide →
          </a>
        )}
        {children}
      </span>
    </span>
  );
}
