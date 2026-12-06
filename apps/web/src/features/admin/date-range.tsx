"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { adminActivityRangeSchema } from "@lumikids/shared";
import type { AdminActivityRange } from "@lumikids/shared";

export function daysThroughToday(days: number, now = new Date()): AdminActivityRange {
  const to = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  const first = new Date(Date.parse(to) - (days - 1) * 86_400_000);
  return { from: first.toISOString().slice(0, 10), to };
}

export function AdminDateRange({ initialDays, range, onChange }: {
  initialDays: number;
  range: AdminActivityRange;
  onChange: (value: AdminActivityRange) => void;
}) {
  const [preset, setPreset] = useState(String(initialDays));
  const [draft, setDraft] = useState(range);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const checked = adminActivityRangeSchema.safeParse(draft);
    if (!checked.success) {
      setError("Chọn khoảng ngày hợp lệ, tối đa 366 ngày.");
      return;
    }
    setError("");
    onChange(checked.data);
  }

  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={submit} aria-label="Khoảng thời gian">
      <label className="asset-label">
        Khoảng thời gian
        <select className="asset-input mt-1" value={preset} onChange={(event) => {
          const value = event.target.value;
          setPreset(value);
          setError("");
          if (value === "custom") setDraft(range);
          else onChange(daysThroughToday(Number(value)));
        }}>
          {[7, 14, 30, 90].map((days) => <option key={days} value={days}>{days} ngày gần nhất</option>)}
          <option value="custom">Tùy chọn</option>
        </select>
      </label>
      {preset === "custom" && <>
        <label className="asset-label">Từ ngày<input className="asset-input mt-1" type="date" value={draft.from} required onChange={(event) => setDraft({ ...draft, from: event.target.value })} /></label>
        <label className="asset-label">Đến ngày<input className="asset-input mt-1" type="date" value={draft.to} required onChange={(event) => setDraft({ ...draft, to: event.target.value })} /></label>
        <button type="submit" className="asset-button-secondary min-h-10">Áp dụng ngày</button>
      </>}
      {error && <p className="basis-full text-sm text-berry" role="alert">{error}</p>}
    </form>
  );
}
