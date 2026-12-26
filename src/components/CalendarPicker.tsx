import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface CalendarPickerProps {
  /** Data no formato yyyy-MM-dd */
  value: string;
  onChange: (value: string) => void;
}

const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];

// Calendário no visual do app, com a semana começando na segunda-feira.
export function CalendarPicker({ value, onChange }: CalendarPickerProps) {
  const selected = value ? parseISO(value) : null;
  const today = new Date();
  const [month, setMonth] = useState<Date>(startOfMonth(selected || today));

  useEffect(() => {
    if (value) setMonth(startOfMonth(parseISO(value)));
  }, [value]);

  const days: Date[] = [];
  const last = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  for (let d = startOfWeek(month, { weekStartsOn: 1 }); d <= last; d = addDays(d, 1)) days.push(d);

  return (
    <div className="bg-surface-hover/20 border border-surface-border rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          aria-label="Mês anterior"
          onClick={() => setMonth(addMonths(month, -1))}
          className="w-9 h-9 flex items-center justify-center rounded-xl border border-surface-border bg-surface text-secondary hover:bg-surface-hover transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-display font-bold text-sm text-secondary uppercase tracking-[0.15em]">
          {format(month, "MMMM 'de' yyyy", { locale: ptBR })}
        </span>
        <button
          type="button"
          aria-label="Próximo mês"
          onClick={() => setMonth(addMonths(month, 1))}
          className="w-9 h-9 flex items-center justify-center rounded-xl border border-surface-border bg-surface text-secondary hover:bg-surface-hover transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="text-center text-[9px] font-bold text-text-muted uppercase tracking-widest py-1">{w}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const isSelected = !!selected && isSameDay(d, selected);
          const isToday = isSameDay(d, today);
          const outside = !isSameMonth(d, month);
          return (
            <button
              key={d.toISOString()}
              type="button"
              aria-label={format(d, "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
              aria-pressed={isSelected}
              onClick={() => onChange(format(d, "yyyy-MM-dd"))}
              className={cn(
                "h-9 rounded-lg text-xs font-bold transition-all border",
                isSelected
                  ? "bg-secondary text-white border-secondary shadow-md"
                  : isToday
                    ? "border-primary text-primary bg-surface"
                    : "border-transparent text-secondary hover:bg-surface-hover",
                outside && !isSelected && "opacity-30"
              )}
            >
              {format(d, "d")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
