export function StepShell({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-5">
        <div className="text-[22px] font-[700] tracking-[-0.012em]">{title}</div>
        <div className="text-[13.5px] text-[#99afda]">{desc}</div>
        <div className="mt-2 text-[11.5px] text-[#7d91bc]">
          <span className="text-[#ffb86b]">*</span> required · everything else is optional and safe to skip — empty sections are left out of the final prompt. Hover the <span className="text-[#9db4dd]">?</span> on any field for help.
        </div>
      </div>
      {children}
    </div>
  );
}
