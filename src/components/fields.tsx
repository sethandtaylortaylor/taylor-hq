"use client";

import { ChevronRight, Check } from "lucide-react";
import { useId, useState } from "react";
import { friendlyDate } from "@/lib/format";

type Option = { value: string; label: string };

function cleanAmount(raw: string): string {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (!cleaned) return "";
  const amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount < 0) return raw;
  return amount.toFixed(2);
}

export function MoneyField({
  name,
  label,
  defaultValue = "",
  placeholder = "0.00",
  required = false,
  big = false,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  big?: boolean;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <label className={big ? "money-entry" : "field money-field"}>
      <span>{label}</span>
      <span className="money-line">
        <span className="money-dollar" aria-hidden>$</span>
        <input
          name={name}
          inputMode="decimal"
          required={required}
          value={value}
          placeholder={placeholder}
          aria-label={label}
          onChange={(event) => setValue(event.target.value)}
          onBlur={() => setValue((current) => cleanAmount(current))}
        />
      </span>
    </label>
  );
}

export function DateField({
  name,
  label,
  defaultValue = "",
  today,
  required = false,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  today: string;
  required?: boolean;
}) {
  const [value, setValue] = useState(defaultValue);
  const friendly = value ? friendlyDate(value, today) : "Choose a date";
  return (
    <label className="field">
      <span>{label}</span>
      <span className="date-control">
        <span className="date-friendly">{friendly}<ChevronRight size={16} aria-hidden /></span>
        <input
          name={name}
          type="date"
          required={required}
          value={value}
          aria-label={label}
          onChange={(event) => setValue(event.target.value)}
        />
      </span>
    </label>
  );
}

export function ChoiceField({
  name,
  label,
  defaultValue = "",
  options,
  onValue,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  options: Option[];
  onValue?: (value: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const popoverId = useId().replace(/:/g, "");
  const current = options.find((option) => option.value === value)?.label ?? "Choose";

  function choose(next: string) {
    setValue(next);
    onValue?.(next);
    document.getElementById(popoverId)?.hidePopover();
  }

  if (options.length <= 2) {
    return (
      <div className="field">
        <span>{label}</span>
        <div className="segment" role="group" aria-label={label}>
          {options.map((option) => (
            <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => choose(option.value)}>{option.label}</button>
          ))}
        </div>
        <input type="hidden" name={name} value={value} />
      </div>
    );
  }

  if (options.length <= 8) {
    return (
      <div className="field">
        <span>{label}</span>
        <div className="chip-row" role="group" aria-label={label}>
          {options.map((option) => (
            <button key={option.value} className={value === option.value ? "chip on" : "chip"} type="button" aria-pressed={value === option.value} onClick={() => choose(option.value)}>{option.label}</button>
          ))}
        </div>
        <input type="hidden" name={name} value={value} />
      </div>
    );
  }

  return (
    <div className="field">
      <span>{label}</span>
      <button className="picker-row" type="button" popoverTarget={popoverId} aria-label={label}>
        <span>{current}</span>
        <ChevronRight size={18} aria-hidden />
      </button>
      <input type="hidden" name={name} value={value} />
      <div id={popoverId} popover="auto" className="sheet">
        <p className="eyebrow">{label}</p>
        <div className="group" role="listbox" aria-label={label}>
          {options.map((option) => (
            <button key={option.value} className="picker-option" type="button" role="option" aria-selected={value === option.value} onClick={() => choose(option.value)}>
              <span>{option.label}</span>
              {value === option.value ? <Check size={18} aria-hidden /> : <span className="check-slot" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
