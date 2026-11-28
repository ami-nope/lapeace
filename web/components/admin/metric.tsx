import type { LucideIcon } from "lucide-react";

export function Metric({
  label,
  value,
  detail,
  icon: Icon,
  accent = "text-[#65d98a]",
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  accent?: string;
}) {
  return (
    <section className="panel min-w-0 px-3 py-3">
      <div className="flex items-start justify-between">
        <p className="mono-label">{label}</p>
        <Icon className={`h-3.5 w-3.5 ${accent}`} aria-hidden="true" />
      </div>
      <p className="mt-2 truncate text-lg leading-6 text-[#c5d5c7]">{value}</p>
      <p className="mt-1 truncate text-[9px] text-[#718276]">{detail}</p>
    </section>
  );
}
