import { gameAssetIdSchema } from "@lumikids/shared";
import { parseAssetReadUrl } from "../game-assets/api";
import type { AssetReadUrl } from "../game-assets/types";

export interface ReferenceAnimal {
  id: string;
  name: string;
  objectType: string;
  habitats: string[];
  hasShadow: boolean;
  image: AssetReadUrl | null;
}

export interface ReferenceEnvironment {
  id: string;
  name: string;
  objectType: string;
  habitat: string | null;
  image: AssetReadUrl | null;
}

export interface ReferenceAssetCatalog {
  animals: ReferenceAnimal[];
  environments: ReferenceEnvironment[];
}

export const HABITAT_LABELS: Record<string, string> = {
  LAND: "Trên cạn",
  WATER: "Dưới nước",
  AIR: "Trên không",
  SAVANNA: "Thảo nguyên",
  GRASSLAND: "Đồng cỏ",
  FOREST: "Rừng",
  TREE: "Trên cây",
  SEA: "Biển",
  RIVER: "Sông",
  LAKE: "Hồ",
  FARM: "Nông trại",
  DESERT: "Sa mạc",
  ARCTIC: "Bắc Cực",
  ANTARCTIC: "Nam Cực",
};

export function habitatLabel(code: string): string {
  return HABITAT_LABELS[code] ?? code;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseAnimal(value: unknown): ReferenceAnimal {
  if (
    !isRecord(value) ||
    !gameAssetIdSchema.safeParse(value.id).success ||
    typeof value.name !== "string" ||
    typeof value.objectType !== "string" ||
    !Array.isArray(value.habitats) ||
    !value.habitats.every((item) => typeof item === "string") ||
    typeof value.hasShadow !== "boolean"
  )
    throw new Error("Danh mục con vật tham khảo chưa hợp lệ.");
  return {
    id: value.id as string,
    name: value.name,
    objectType: value.objectType,
    habitats: value.habitats as string[],
    hasShadow: value.hasShadow,
    image: value.image === null || value.image === undefined ? null : parseAssetReadUrl(value.image),
  };
}

function parseEnvironment(value: unknown): ReferenceEnvironment {
  if (
    !isRecord(value) ||
    !gameAssetIdSchema.safeParse(value.id).success ||
    typeof value.name !== "string" ||
    typeof value.objectType !== "string" ||
    !(value.habitat === null || typeof value.habitat === "string")
  )
    throw new Error("Danh mục môi trường tham khảo chưa hợp lệ.");
  return {
    id: value.id as string,
    name: value.name,
    objectType: value.objectType,
    habitat: value.habitat,
    image: value.image === null || value.image === undefined ? null : parseAssetReadUrl(value.image),
  };
}

export function parseReferenceAssetCatalog(value: unknown): ReferenceAssetCatalog {
  if (!isRecord(value) || !Array.isArray(value.animals) || !Array.isArray(value.environments))
    throw new Error("Danh mục học liệu tham khảo chưa hợp lệ.");
  return {
    animals: value.animals.map(parseAnimal),
    environments: value.environments.map(parseEnvironment),
  };
}

/** Earliest signed-URL expiry across all reference pictures, or null if none are signed. */
export function referenceCatalogExpireAt(catalog: ReferenceAssetCatalog): number | null {
  const times = [...catalog.animals, ...catalog.environments]
    .map((item) => (item.image ? Date.parse(item.image.expiresAt) : Number.NaN))
    .filter(Number.isFinite);
  return times.length ? Math.min(...times) : null;
}

function normalizeVietnamese(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim();
}

export function filterReferenceAnimals(
  animals: readonly ReferenceAnimal[],
  query: string,
): ReferenceAnimal[] {
  const needle = normalizeVietnamese(query);
  if (!needle) return [...animals];
  return animals.filter((animal) => {
    const haystack = normalizeVietnamese(
      [animal.name, animal.objectType, ...animal.habitats.map(habitatLabel)].join(" "),
    );
    return haystack.includes(needle);
  });
}

export function filterReferenceEnvironments(
  environments: readonly ReferenceEnvironment[],
  query: string,
): ReferenceEnvironment[] {
  const needle = normalizeVietnamese(query);
  if (!needle) return [...environments];
  return environments.filter((env) => {
    const haystack = normalizeVietnamese(
      [env.name, env.objectType, env.habitat ? habitatLabel(env.habitat) : ""].join(" "),
    );
    return haystack.includes(needle);
  });
}

