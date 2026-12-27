import { useEffect, useRef, useState } from "react";

/**
 * Two-step confirm button: first click arms it (label changes), second
 * click executes. Disarms on blur or after 4 seconds.
 */
export function ConfirmButton({
  label,
  confirmLabel = "Confirm?",
  onConfirm,
  className = "px-3 py-[6px] rounded-full text-[12px] font-[600] bg-red-500/15 text-[#ffb3ba] hover:bg-red-500/25 transition disabled:opacity-40 disabled:pointer-events-none",
  disabled,
}: {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  className?: string;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
          if (timer.current) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setArmed(false), 4000);
        }
      }}
      onBlur={() => setArmed(false)}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}
