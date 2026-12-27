import { classNames } from "../../utils/classNames";

export function GlassPanel({
  children,
  className = "",
  interactive = false,
}: {
  children: React.ReactNode;
  className?: string;
  /** Adds the hover-lift card treatment (use for clickable/standalone cards). */
  interactive?: boolean;
}) {
  return (
    <div className={classNames("glass rounded-[22px]", interactive && "card-hover", className)}>
      {children}
    </div>
  );
}
