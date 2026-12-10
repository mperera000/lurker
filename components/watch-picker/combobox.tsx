"use client";

import { useId, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type ComboOption = { key: string; label: ReactNode };

/** A text field with a suggestion list. Arrow keys move, Enter picks, Escape closes. */
export function Combobox({
  label,
  value,
  onValueChange,
  options,
  onSelect,
  placeholder,
  status,
  autoFocus,
  disabled,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: ComboOption[];
  onSelect: (key: string) => void;
  placeholder?: string;
  /** Shown under the list and read by screen readers (e.g. "Searching X…"). */
  status?: string | null;
  autoFocus?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const showList = open && options.length > 0;

  function pick(index: number) {
    const option = options[index];
    if (!option) return;
    onSelect(option.key);
    setOpen(false);
  }

  return (
    <div className="relative space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          onValueChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, options.length - 1));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (event.key === "Enter" && showList) {
            event.preventDefault();
            pick(active);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-md"
        >
          {options.map((option, index) => (
            <li
              key={option.key}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={cn(
                "cursor-pointer rounded px-2.5 py-2 text-sm",
                index === active ? "bg-secondary" : "hover:bg-secondary/60",
              )}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(index)}
            >
              {option.label}
            </li>
          ))}
        </ul>
      ) : null}
      <p aria-live="polite" className="min-h-4 text-[11px] text-muted-foreground">
        {status ?? ""}
      </p>
    </div>
  );
}
