import { classNames } from "../../utils/classNames";
import { helpForLabel } from "../../constants/fieldHelp";
import { Tooltip } from "./Tooltip";

/**
 * Form field wrapper.
 * - `required` fields get an amber `*`; everything else is explicitly
 *   marked "optional" (the builder tolerates empty fields — the prompt
 *   engine omits empty sections instead of rendering placeholders).
 * - Every field gets a hover/focus tooltip (help text keyed by label in
 *   fieldHelp.ts, with a Guide link where relevant).
 */
export function Field({
  label, hint, children, wide, required, tooltip,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  wide?: boolean;
  required?: boolean;
  /** override the auto help text for this label */
  tooltip?: string;
}) {
  const help = helpForLabel(label);
  return (
    <div className={classNames("space-y-2", wide && "md:col-span-2")}>
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12.5px] tracking-wide text-[#c9d6f3] font-[500]">
          <span>
            {label}
            {required && <span className="ml-1 text-[#ffb86b]" aria-label="required">*</span>}
          </span>
          <Tooltip text={tooltip ?? help.help} guide={help.guide} />
        </div>
        <div className="flex items-baseline gap-2 text-right">
          {hint && <div className="text-[11px] text-[#7f92bd]">{hint}</div>}
          {!required && <div className="text-[10px] uppercase tracking-wide text-[#61759e]">optional</div>}
        </div>
      </div>
      {children}
    </div>
  );
}
