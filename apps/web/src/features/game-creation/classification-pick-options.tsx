"use client";
import { CLASSIFICATION_PICK_MAX_ITEMS } from "@lumikids/shared";
import type { ClassificationPickOptions } from "@lumikids/shared";
import type { ReferenceAnimal, ReferenceEnvironment } from "./reference-assets";

export interface ClassificationPickDraft {
  id: string;
  animalAssetId: string;
  environmentAssetIds: string[];
}

/** Request options sent to the API: no prompt, no model call. */
export function classificationPickOptions(rows: readonly ClassificationPickDraft[]): ClassificationPickOptions {
  return {
    items: rows.map(({ animalAssetId, environmentAssetIds }) => ({
      animalAssetId,
      environmentAssetIds: [...environmentAssetIds],
    })),
  };
}

/** Toggles one environment ID in a row's selected list while preserving selection order. */
export function toggleEnvironmentId(current: readonly string[], envId: string): string[] {
  return current.includes(envId)
    ? current.filter((id) => id !== envId)
    : [...current, envId];
}

/** First problem that blocks creating the game, or "" when the picks are complete. */
export function classificationPickIssue(
  rows: readonly ClassificationPickDraft[],
  animals: readonly ReferenceAnimal[],
  environments: readonly ReferenceEnvironment[],
): string {
  if (rows.length < 1 || rows.length > CLASSIFICATION_PICK_MAX_ITEMS)
    return `Chọn từ 1 đến ${CLASSIFICATION_PICK_MAX_ITEMS} con vật.`;
  const validEnvs = new Set(environments.map((env) => env.id));
  if (
    rows.some(
      (row) =>
        !animals.some((animal) => animal.id === row.animalAssetId) ||
        row.environmentAssetIds.length === 0 ||
        row.environmentAssetIds.some((envId) => !validEnvs.has(envId)),
    )
  )
    return "Mỗi con vật cần chọn ít nhất một môi trường sống đúng.";
  if (new Set(rows.map((row) => row.animalAssetId)).size !== rows.length)
    return "Mỗi con vật chỉ chọn một lần.";
  const distinctEnvs = new Set(rows.flatMap((row) => row.environmentAssetIds));
  if (distinctEnvs.size < 2) return "Cần ít nhất hai môi trường khác nhau để bé phân loại.";
  if (distinctEnvs.size > 10) return "Tối đa 10 môi trường khác nhau trong một trò chơi.";
  return "";
}

/** Environments whose habitat matches the animal's declared habitats come first. */
export function environmentChoices(animal: ReferenceAnimal | undefined, environments: readonly ReferenceEnvironment[]) {
  const fits = (env: ReferenceEnvironment) => Boolean(animal && env.habitat && animal.habitats.includes(env.habitat));
  return { suggested: environments.filter(fits), others: environments.filter((env) => !fits(env)) };
}

export function ClassificationPickOptionsForm({
  animals,
  environments,
  value,
  onChange,
  showErrors,
}: {
  animals: readonly ReferenceAnimal[];
  environments: readonly ReferenceEnvironment[];
  value: ClassificationPickDraft[];
  onChange: (rows: ClassificationPickDraft[]) => void;
  showErrors: boolean;
}) {
  const issue = classificationPickIssue(value, animals, environments);
  const distinctGroupCount = new Set(value.flatMap((row) => row.environmentAssetIds)).size;
  const update = (id: string, patch: Partial<ClassificationPickDraft>) =>
    onChange(value.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const nextId = () => `p${Math.max(0, ...value.map((row) => Number(row.id.slice(1)) || 0)) + 1}`;
  return (
    <div className="mt-6">
      <p className="text-base font-semibold">2. Con vật và nơi sống</p>
      <p className="mt-1 text-xs leading-5 text-ink-soft">
        Chọn con vật rồi tích một hoặc nhiều môi trường đúng (ví dụ con ếch có thể chọn cả Dưới nước và Trên cạn). Khi bé thả vào bất kỳ môi trường nào đã tích đều tính đúng. Không dùng AI.
      </p>
      <ol className="mt-3 grid gap-3">
        {value.map((row, index) => {
          const animal = animals.find((entry) => entry.id === row.animalAssetId);
          const { suggested, others } = environmentChoices(animal, environments);
          const suggestedIds = new Set(suggested.map((env) => env.id));
          const orderedEnvironments = [...suggested, ...others];
          const taken = new Set(value.filter((entry) => entry.id !== row.id).map((entry) => entry.animalAssetId));
          return (
            <li key={row.id} className="space-y-2.5 rounded-xl border border-line bg-cream/40 p-3">
              <div className="grid items-end gap-2 sm:grid-cols-[3.5rem_1fr_auto]">
                <span className="pb-2.5 text-sm font-semibold">Con {index + 1}</span>
                <label className="text-xs text-ink-soft">
                  Con vật
                  <select
                    className="asset-input mt-1 min-h-11 w-full"
                    value={row.animalAssetId}
                    onChange={(event) => update(row.id, { animalAssetId: event.target.value })}
                  >
                    <option value="">Chọn con vật</option>
                    {animals.map((entry) => (
                      <option key={entry.id} value={entry.id} disabled={taken.has(entry.id)}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="asset-button-secondary min-h-11"
                  aria-label={`Xóa con ${index + 1}`}
                  disabled={value.length <= 1}
                  onClick={() => onChange(value.filter((entry) => entry.id !== row.id))}
                >
                  ✕
                </button>
              </div>
              <fieldset>
                <legend className="text-xs font-medium text-ink-soft">
                  Nơi sống đúng (tích 1 hoặc nhiều đáp án)
                  {row.environmentAssetIds.length > 0 && (
                    <span className="ml-1.5 font-semibold text-leaf">
                      · Đã chọn {row.environmentAssetIds.length}
                    </span>
                  )}
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {orderedEnvironments.map((env) => {
                    const checked = row.environmentAssetIds.includes(env.id);
                    const isSuggested = suggestedIds.has(env.id);
                    return (
                      <label
                        key={env.id}
                        data-suggested={isSuggested ? "true" : undefined}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          checked
                            ? "border-leaf bg-leaf-soft font-semibold text-ink"
                            : isSuggested
                              ? "border-leaf/35 bg-paper text-ink hover:border-leaf"
                              : "border-line bg-paper text-ink-soft hover:border-ink/30"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-leaf"
                          checked={checked}
                          onChange={() =>
                            update(row.id, {
                              environmentAssetIds: toggleEnvironmentId(row.environmentAssetIds, env.id),
                            })
                          }
                        />
                        <span>{env.name}</span>
                        {isSuggested && (
                          <span className="rounded bg-leaf/15 px-1 py-0.5 text-[10px] font-medium text-leaf">
                            Gợi ý
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {value.length < CLASSIFICATION_PICK_MAX_ITEMS ? (
          <button
            type="button"
            className="asset-text-button"
            onClick={() => onChange([...value, { id: nextId(), animalAssetId: "", environmentAssetIds: [] }])}
          >
            + Thêm con vật ({value.length}/{CLASSIFICATION_PICK_MAX_ITEMS})
          </button>
        ) : (
          <span />
        )}
        {distinctGroupCount > 0 && (
          <span className="text-xs text-ink-soft">
            Số nhóm môi trường trên bảng: <strong className="text-ink">{distinctGroupCount}</strong>
          </span>
        )}
      </div>
      {showErrors && issue && <p role="alert" className="mt-2 text-sm text-berry">{issue}</p>}
    </div>
  );
}
