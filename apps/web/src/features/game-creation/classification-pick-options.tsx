"use client";
import { CLASSIFICATION_PICK_MAX_ITEMS } from "@lumikids/shared";
import type { ClassificationPickOptions } from "@lumikids/shared";
import type { ReferenceAnimal, ReferenceEnvironment } from "./reference-assets";

export interface ClassificationPickDraft { id: string; animalAssetId: string; environmentAssetId: string }

/** Request options sent to the API: no prompt, no model call. */
export function classificationPickOptions(rows: readonly ClassificationPickDraft[]): ClassificationPickOptions {
  return { items: rows.map(({ animalAssetId, environmentAssetId }) => ({ animalAssetId, environmentAssetId })) };
}

/** First problem that blocks creating the game, or "" when the picks are complete. */
export function classificationPickIssue(
  rows: readonly ClassificationPickDraft[],
  animals: readonly ReferenceAnimal[],
  environments: readonly ReferenceEnvironment[],
): string {
  if (rows.length < 1 || rows.length > CLASSIFICATION_PICK_MAX_ITEMS) return `Chọn từ 1 đến ${CLASSIFICATION_PICK_MAX_ITEMS} con vật.`;
  if (rows.some((row) => !animals.some((animal) => animal.id === row.animalAssetId) || !environments.some((env) => env.id === row.environmentAssetId)))
    return "Mỗi dòng cần chọn một con vật và môi trường sống của nó.";
  if (new Set(rows.map((row) => row.animalAssetId)).size !== rows.length) return "Mỗi con vật chỉ chọn một lần.";
  if (new Set(rows.map((row) => row.environmentAssetId)).size < 2) return "Cần ít nhất hai môi trường khác nhau để bé phân loại.";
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
  const update = (id: string, patch: Partial<ClassificationPickDraft>) =>
    onChange(value.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const nextId = () => `p${Math.max(0, ...value.map((row) => Number(row.id.slice(1)) || 0)) + 1}`;
  return (
    <div className="mt-6">
      <p className="text-base font-semibold">2. Con vật và nơi sống</p>
      <p className="mt-1 text-xs leading-5 text-ink-soft">
        Mỗi dòng là một con vật bé cần xếp. Môi trường bạn chọn là đáp án đúng; các môi trường khác nhau trở thành các nhóm. Không dùng AI.
      </p>
      <ol className="mt-3 grid gap-3">
        {value.map((row, index) => {
          const animal = animals.find((entry) => entry.id === row.animalAssetId);
          const { suggested, others } = environmentChoices(animal, environments);
          const taken = new Set(value.filter((entry) => entry.id !== row.id).map((entry) => entry.animalAssetId));
          return (
            <li key={row.id} className="grid items-end gap-2 sm:grid-cols-[3.5rem_1fr_1fr_auto]">
              <span className="text-sm font-semibold">Con {index + 1}</span>
              <label className="text-xs text-ink-soft">
                Con vật
                <select className="asset-input mt-1 min-h-11 w-full" value={row.animalAssetId} onChange={(event) => update(row.id, { animalAssetId: event.target.value })}>
                  <option value="">Chọn con vật</option>
                  {animals.map((entry) => (
                    <option key={entry.id} value={entry.id} disabled={taken.has(entry.id)}>{entry.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-ink-soft">
                Nơi sống (đáp án)
                <select className="asset-input mt-1 min-h-11 w-full" value={row.environmentAssetId} onChange={(event) => update(row.id, { environmentAssetId: event.target.value })}>
                  <option value="">Chọn môi trường</option>
                  {suggested.length > 0 && (
                    <optgroup label="Hợp với con vật">
                      {suggested.map((env) => <option key={env.id} value={env.id}>{env.name}</option>)}
                    </optgroup>
                  )}
                  <optgroup label={suggested.length ? "Môi trường khác" : "Môi trường"}>
                    {others.map((env) => <option key={env.id} value={env.id}>{env.name}</option>)}
                  </optgroup>
                </select>
              </label>
              <button type="button" className="asset-button-secondary min-h-11" aria-label={`Xóa con ${index + 1}`} disabled={value.length <= 1} onClick={() => onChange(value.filter((entry) => entry.id !== row.id))}>
                ✕
              </button>
            </li>
          );
        })}
      </ol>
      {value.length < CLASSIFICATION_PICK_MAX_ITEMS && (
        <button type="button" className="asset-text-button mt-3" onClick={() => onChange([...value, { id: nextId(), animalAssetId: "", environmentAssetId: "" }])}>
          + Thêm con vật ({value.length}/{CLASSIFICATION_PICK_MAX_ITEMS})
        </button>
      )}
      {showErrors && issue && <p role="alert" className="mt-2 text-sm text-berry">{issue}</p>}
    </div>
  );
}
