import React, { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InlineSelectOption {
  value: string;
  label: string;
}

interface InlineSelectProps {
  value: string;
  options: InlineSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}

// Seletor no visual do app. A lista abre dentro do fluxo da página
// (não flutua), então nunca é cortada pelo modal.
export function InlineSelect({ value, options, onChange, placeholder = "Selecionar" }: InlineSelectProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <div className={cn("rounded-xl border transition-all bg-surface-hover/20", open ? "border-primary" : "border-surface-border")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className={cn("text-[11px] font-bold uppercase tracking-[0.15em] leading-snug", selected ? "text-secondary" : "text-text-muted")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-text-muted shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div role="listbox" className="border-t border-surface-border p-1.5 max-h-56 overflow-y-auto space-y-1">
          {options.map((o) => {
            const active = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={cn(
                  "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left text-[11px] font-bold uppercase tracking-[0.12em] leading-snug transition-colors",
                  active ? "bg-secondary text-white" : "text-secondary hover:bg-surface-hover"
                )}
              >
                <span>{o.label}</span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
