export type MeasurementIconName = "add" | "trash" | "confirm" | "pour" | "undo" | "reset" | "horizontal" | "vertical" | "retry" | "star";

export function MeasurementIcon({ name }: { name: MeasurementIconName }) {
  return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "add" && <><path d="M16 5v22M5 16h22" /></>}
    {name === "trash" && <><path d="M5 9h22M12 9V5h8v4M8 9l2 19h12l2-19M13 14v9M19 14v9" /></>}
    {name === "confirm" && <path d="m6 16 7 7L27 8" />}
    {name === "pour" && <><path d="m5 5 15 5-4 12-14-5ZM20 10l5 2-3 6-4-1M24 20s-4 5-4 7a4 4 0 0 0 8 0c0-2-4-7-4-7Z" /></>}
    {name === "undo" && <><path d="M9 8v14c0 7 14 7 14 0V8M6 8h20M12 15h8" /></>}
    {name === "reset" && <><path d="M6 11a11 11 0 1 1-1 10M5 4v8h8" /><path d="m15 11-3 8h7l-3 5" /></>}
    {(name === "horizontal" || name === "vertical") && <g transform={name === "vertical" ? "rotate(-90 16 16)" : undefined}><rect x="3" y="9" width="26" height="14" rx="3" /><path d="M9 10v5M16 10v8M23 10v5" /></g>}
    {name === "retry" && <><path d="M7 12a10 10 0 1 1-1 10M6 5v8h8" /></>}
    {name === "star" && <path d="m16 3 4 8 9 1-6.5 6.5L24 28l-8-4.5L8 28l1.5-9.5L3 12l9-1Z" fill="currentColor" />}
  </svg>;
}
