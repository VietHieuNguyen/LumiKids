import { CLOCK_MAX_QUESTIONS, formatClockTime, parseClockTime } from "@lumikids/shared";
import type { ClockTimeValue } from "@lumikids/shared";

/** Why one typed time cannot be used, or null when it can. */
export function clockTimeError(texts: readonly string[], index: number): string | null {
  const time = parseClockTime(texts[index] ?? "");
  if (!time) return "Nhập giờ dạng 1:00, 1:50 hoặc 2:30 (giờ 1–12, phút chia hết cho 5).";
  const label = formatClockTime(time);
  if (texts.slice(0, index).some((text) => { const other = parseClockTime(text); return other && formatClockTime(other) === label; }))
    return "Giờ này đã có ở câu trước.";
  return null;
}

/** The request's times, in the adult's order, or null while any row is empty, invalid or repeated. */
export function clockTimesFromText(texts: readonly string[]): { times: ClockTimeValue[] } | null {
  if (texts.length < 1 || texts.length > CLOCK_MAX_QUESTIONS || texts.some((_, index) => clockTimeError(texts, index))) return null;
  return { times: texts.map((text) => parseClockTime(text)!) };
}

/**
 * One row per question: the adult types the time to show (1:00, 1:50, 2:30…), "+" adds a question
 * up to five. There is no difficulty here: the adult picks it after playing the preview.
 */
export function ClockOptionsForm({ value, onChange, showErrors = false }: { value: string[]; onChange: (value: string[]) => void; showErrors?: boolean }) {
  return <fieldset className="mt-6">
    <legend className="text-base font-semibold">2. Giờ của từng câu</legend>
    <p className="mt-1 text-xs leading-5 text-ink-soft">Mỗi ô là một câu. Bé quay cả kim giờ và kim phút. Độ khó chọn sau khi chơi thử.</p>
    <ol className="mt-3 space-y-3">
      {value.map((text, index) => {
        const error = showErrors || text.trim() ? clockTimeError(value, index) : null;
        const inputId = `clock-time-${index}`;
        return <li key={index}>
          <div className="flex items-center gap-3">
            <label htmlFor={inputId} className="w-16 shrink-0 text-sm font-semibold">Câu {index + 1}</label>
            <input
              id={inputId}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="2:30"
              value={text}
              maxLength={12}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${inputId}-error` : undefined}
              onChange={(event) => onChange(value.map((entry, i) => (i === index ? event.target.value : entry)))}
              className={`asset-input w-32 text-center text-lg font-bold tabular-nums ${error ? "border-berry" : ""}`}
            />
            {value.length > 1 && <button type="button" aria-label={`Xóa câu ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-paper text-xl text-ink-soft">×</button>}
          </div>
          {error && <p id={`${inputId}-error`} className="mt-1 text-xs text-berry">{error}</p>}
        </li>;
      })}
    </ol>
    <button
      type="button"
      aria-label="Thêm câu"
      disabled={value.length >= CLOCK_MAX_QUESTIONS}
      onClick={() => onChange([...value, ""])}
      className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl border-2 border-dashed border-leaf px-4 font-semibold text-leaf disabled:cursor-not-allowed disabled:border-line disabled:text-ink-soft"
    >
      <span aria-hidden="true" className="text-xl leading-none">+</span>
      {value.length >= CLOCK_MAX_QUESTIONS ? `Tối đa ${CLOCK_MAX_QUESTIONS} câu` : "Thêm câu"}
    </button>
  </fieldset>;
}
