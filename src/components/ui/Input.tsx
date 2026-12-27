import { classNames } from "../../utils/classNames";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={classNames(
        "w-full rounded-[14px] glass-soft px-[14px] py-[11px] text-[14.5px] outline-none text-[#eaf2ff] placeholder-[#8d9ec3] transition-all duration-200 hover:border-[#aac6ff33] focus:border-[#8bbcff66] focus:ring-sky",
        props.className,
      )}
    />
  );
}
