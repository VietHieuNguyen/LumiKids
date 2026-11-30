import {
  TIME_SLOTS,
  WEEK_DAYS,
  WEEK_DAY_LABELS,
  WEEK_TRAIN_MAX_MISSING,
  timeSequenceSchema,
  timeSequenceStageIssues,
  voiceInstructionText,
} from '@lumikids/shared';
import type {
  TimeSequenceContent,
  TimeSequenceDraft,
  TimeSequenceStage,
  TimeSequenceStageSpec,
  TimeSlot,
  WeekDay,
} from '@lumikids/shared';
import type { CandidateAsset } from '@lumikids/ai-client';
import { normalize } from './asset-selection.js';
import { accentedWords, assetAliases, namedAssetMatches } from './named-assets.js';

/** Finds every picture enriched as a daily activity (the value is part of the searchable attributes). */
export const TIME_SEQUENCE_SEARCH_TERMS = ['daily_activity'];
/** Missing days when the request names none. */
const DEFAULT_MISSING_DAYS = 2;
/** Distractor cards when the request names no number of cards. */
const DEFAULT_DISTRACTORS = 3;
/** Short enough for 3–6-year-olds to follow by ear. */
export const MAX_TIMELINE_WORDS = 30;

/** An activity picture with the phrase the voice says ("bé tưới cây"). */
export interface ActivityPicture {
  asset: CandidateAsset;
  phrase: string;
}
export type ActivityPool = ActivityPicture[];

/** "bé tưới cây": the first alias that starts with "bé", or "bé " + the first alias. */
export function activityPhrase(asset: CandidateAsset): string | null {
  const aliases = assetAliases(asset).map((alias) => alias.trim().toLowerCase()).filter(Boolean);
  const own = aliases.find((alias) => alias.startsWith('bé '));
  if (own) return own;
  return aliases[0] ? `bé ${aliases[0]}` : null;
}

/** ACTIVE, NORMAL pictures declared as daily activities, each with a phrase to say. */
export function activityPool(candidates: readonly CandidateAsset[]): ActivityPool {
  return [...candidates]
    .filter((asset) => asset.attributes.category === 'DAILY_ACTIVITY' && asset.attributes.variant !== 'SHADOW')
    .sort((a, b) => a.id.localeCompare(b.id))
    .flatMap((asset) => {
      const phrase = activityPhrase(asset);
      return phrase ? [{ asset, phrase }] : [];
    });
}

const core = (phrase: string) => ` ${phrase.replace(/^bé /, '')} `;
/** Two activities whose phrases contain each other ("đọc sách" / "đọc sách cùng gia đình") tell an unclear story. */
export function ambiguousActivities(a: ActivityPicture, b: ActivityPicture): boolean {
  const [x, y] = [core(a.phrase), core(b.phrase)];
  return x.includes(y) || y.includes(x);
}

// ---------- Reading the request ----------

const folded = (text: string) => ` ${normalize(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const DAY_WORDS: Record<string, WeekDay> = {
  hai: 'MONDAY', '2': 'MONDAY',
  ba: 'TUESDAY', '3': 'TUESDAY',
  tư: 'WEDNESDAY', '4': 'WEDNESDAY',
  năm: 'THURSDAY', '5': 'THURSDAY',
  sáu: 'FRIDAY', '6': 'FRIDAY',
  bảy: 'SATURDAY', '7': 'SATURDAY',
};
/** "phiên thứ hai", "màn thứ ba": ordinals, not days. */
const ORDINAL_BEFORE = new Set(['phiên', 'màn', 'câu', 'lần', 'toa', 'bước', 'trí', 'hạng', 'tầng', 'bài']);

/** The days the request names (Thứ Hai … Chủ Nhật, also "thứ 2", "t2", "cn"), in week order. */
export function promptWeekDays(prompt: string): WeekDay[] {
  const tokens = accentedWords(prompt).trim().split(' ');
  const days = new Set<WeekDay>();
  tokens.forEach((token, i) => {
    if (token === 'thứ' && DAY_WORDS[tokens[i + 1]] && !ORDINAL_BEFORE.has(tokens[i - 1] ?? '')) days.add(DAY_WORDS[tokens[i + 1]]);
    if (token === 'chủ' && tokens[i + 1] === 'nhật') days.add('SUNDAY');
    if (token === 'cn') days.add('SUNDAY');
    const short = /^t([2-7])$/.exec(token);
    if (short) days.add(DAY_WORDS[short[1]]);
  });
  return WEEK_DAYS.filter((day) => days.has(day));
}

const NUMBER_WORDS: Record<string, number> = { một: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, sáu: 6, bảy: 7, tám: 8, chín: 9, mười: 10 };
const CARD_WORDS = ['đáp án', 'thẻ', 'lựa chọn', 'phương án', 'thẻ ngày'];
/** "5 đáp án", "năm thẻ": the number of day cards the request asks for, or null. */
export function promptCardCount(prompt: string): number | null {
  const text = accentedWords(prompt);
  for (const word of CARD_WORDS) {
    const match = new RegExp(` (\\d{1,2}|${Object.keys(NUMBER_WORDS).join('|')}) ${word} `, 'u').exec(text);
    if (match) return /^\d+$/.test(match[1]) ? Number(match[1]) : NUMBER_WORDS[match[1]];
  }
  return null;
}

const WEEK_KEYS = ['tau', 'bay ngay', '7 ngay', 'trong tuan', 'ngay trong tuan', 'thu tu cac ngay'];
const DIARY_KEYS = ['nhat ky', 'hom qua', 'hom nay', 'ngay mai', 'ba ngay', '3 ngay'];
/** Which kinds of stage the request asks for in words (both false: the model decides). */
export function promptModes(prompt: string): { week: boolean; diary: boolean } {
  const text = folded(prompt);
  return {
    week: WEEK_KEYS.some((key) => text.includes(` ${key} `)) || promptWeekDays(prompt).length > 0,
    diary: DIARY_KEYS.some((key) => text.includes(` ${key} `)),
  };
}

const TIME_WORDS: [string, TimeSlot][] = [['hôm qua', 'YESTERDAY'], ['hôm nay', 'TODAY'], ['ngày mai', 'TOMORROW']];
/**
 * Pairs the request states explicitly: "hôm qua bé tưới cây, hôm nay bé đọc sách…". An activity is
 * tied to a day only when it is the single activity named between that day word and the next one.
 */
export function promptTimeMapping(prompt: string, pool: ActivityPool): Map<string, TimeSlot> {
  const text = accentedWords(prompt);
  const marks: { at: number; slot: TimeSlot }[] = [];
  for (const [word, slot] of TIME_WORDS) {
    let at = text.indexOf(` ${word} `);
    while (at >= 0) {
      marks.push({ at, slot });
      at = text.indexOf(` ${word} `, at + 1);
    }
  }
  marks.sort((a, b) => a.at - b.at);
  const matches = namedAssetMatches(prompt, pool.map((picture) => picture.asset));
  const pairs = new Map<string, TimeSlot>();
  marks.forEach((mark, i) => {
    const end = marks[i + 1]?.at ?? Number.POSITIVE_INFINITY;
    const inside = [...new Set(matches.filter((m) => m.start > mark.at && m.start < end).map((m) => m.id))];
    if (inside.length === 1) pairs.set(inside[0], mark.slot);
  });
  return pairs;
}

// ---------- Wording ----------

function dayList(days: readonly WeekDay[]): string {
  const labels = days.map((day) => WEEK_DAY_LABELS[day]);
  return labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(', ')} và ${labels[labels.length - 1]}`;
}
export function weekTrainInstruction(missingDays: readonly WeekDay[]): string {
  return voiceInstructionText(`Bé hãy tìm ${dayList(missingDays)} để hoàn thành chuyến tàu nhé!`);
}
/** The story the voice tells; it is exactly the answer mapping, nothing more. */
export function timelineInstruction(phrases: Record<TimeSlot, string>): string {
  const tomorrow = phrases.TOMORROW.replace(/^bé /, 'bé sẽ ');
  return voiceInstructionText(
    `Hôm qua ${phrases.YESTERDAY}, hôm nay ${phrases.TODAY}, ngày mai ${tomorrow}. Bé hãy xếp tranh vào đúng ngày nhé!`,
  );
}
export const wordCount = (text: string) => text.trim().split(/\s+/).length;

// ---------- Building ----------

export type TimeSequenceBuildResult =
  | { ok: true; content: TimeSequenceContent; warnings: string[]; unavailableRequests: string[] }
  | { ok: false; errors: string[] }
  | { ok: false; insufficient: true };

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
const sameOrder = (a: readonly string[], b: readonly string[]) => a.every((value, i) => value === b[i]);

interface BuildOptions {
  pool: ActivityPool;
  random: () => number;
}

/**
 * Builds the stages from specs (the adult's edits, or the model's reading turned into specs). Cards,
 * answers and wording come from domain rules only. Returns error codes for an invalid spec.
 */
export function buildTimeSequenceStages(
  specs: readonly TimeSequenceStageSpec[],
  { pool, random }: BuildOptions,
): { ok: true; content: TimeSequenceContent; warnings: string[] } | { ok: false; errors: string[] } {
  const errors = new Set<string>();
  const warnings = new Set<string>();
  const byId = new Map(pool.map((picture) => [picture.asset.id, picture]));
  const takenIds = new Set(specs.flatMap((spec) => (spec.id ? [spec.id] : [])));
  if (takenIds.size !== specs.filter((spec) => spec.id).length) errors.add('TIME_SEQUENCE_DUPLICATE_STAGE');
  let next = 1;
  const freshId = () => {
    while (takenIds.has(`s${next}`)) next++;
    takenIds.add(`s${next}`);
    return `s${next}`;
  };
  const stages: TimeSequenceStage[] = [];
  for (const spec of specs) {
    const id = spec.id ?? freshId();
    if (spec.mode === 'WEEK_TRAIN') {
      const missingDays = WEEK_DAYS.filter((day) => spec.missingDays.includes(day));
      if (missingDays.length !== spec.missingDays.length || missingDays.length > WEEK_TRAIN_MAX_MISSING) {
        errors.add('TIME_SEQUENCE_DAYS_INVALID');
        continue;
      }
      const kept = spec.cards && new Set(spec.cards).size === spec.cards.length && missingDays.every((day) => spec.cards!.includes(day));
      let cards: WeekDay[];
      if (kept) cards = [...spec.cards!];
      else {
        const asked = spec.cardCount ?? null;
        const wanted = asked ?? missingDays.length + DEFAULT_DISTRACTORS;
        const count = Math.min(WEEK_DAYS.length, Math.max(missingDays.length, wanted));
        if (asked !== null && count !== asked) warnings.add('TIME_SEQUENCE_CARD_COUNT_ADJUSTED');
        const shown = WEEK_DAYS.filter((day) => !missingDays.includes(day));
        cards = shuffle([...missingDays, ...shuffle(shown, random).slice(0, count - missingDays.length)], random);
      }
      stages.push({ id, mode: 'WEEK_TRAIN', missingDays, cards, instruction: weekTrainInstruction(missingDays) });
      continue;
    }
    const assetIds = TIME_SLOTS.map((slot) => spec.activities[slot]);
    const pictures = assetIds.map((assetId) => byId.get(assetId));
    if (pictures.some((picture) => !picture)) {
      errors.add('TIME_SEQUENCE_UNKNOWN_ACTIVITY');
      continue;
    }
    if (new Set(assetIds).size !== assetIds.length) {
      errors.add('TIME_SEQUENCE_DUPLICATE_ACTIVITY');
      continue;
    }
    // The adult picked these pictures: close activities (đọc sách / đọc sách cùng gia đình) are allowed.
    const [a, b, c] = pictures as ActivityPicture[];
    const keptOrder =
      spec.cardOrder &&
      new Set(spec.cardOrder).size === 3 &&
      spec.cardOrder.every((assetId) => assetIds.includes(assetId)) &&
      !sameOrder(spec.cardOrder, assetIds);
    let order = keptOrder ? [...spec.cardOrder!] : shuffle(assetIds, random);
    // Never show the pictures in the answer order: rotate once when the shuffle lands there.
    if (sameOrder(order, assetIds)) order = [...order.slice(1), order[0]];
    const cards = order.map((assetId, i) => ({ id: `${id}-${'abc'[i]}`, assetId }));
    const cardOf = (assetId: string) => cards.find((card) => card.assetId === assetId)!.id;
    const phrases = { YESTERDAY: a.phrase, TODAY: b.phrase, TOMORROW: c.phrase };
    const instruction = timelineInstruction(phrases);
    if (wordCount(instruction) > MAX_TIMELINE_WORDS) {
      errors.add('TIME_SEQUENCE_INSTRUCTION_TOO_LONG');
      continue;
    }
    stages.push({
      id,
      mode: 'DAILY_TIMELINE',
      cards,
      answer: { YESTERDAY: cardOf(a.asset.id), TODAY: cardOf(b.asset.id), TOMORROW: cardOf(c.asset.id) },
      instruction,
    });
  }
  for (const stage of stages) timeSequenceStageIssues(stage).forEach(() => errors.add('TIME_SEQUENCE_STAGE_INVALID'));
  if (errors.size) return { ok: false, errors: [...errors] };
  const parsed = timeSequenceSchema.safeParse({
    schemaVersion: 1,
    gameType: 'TIME_SEQUENCE',
    instruction: voiceInstructionText('Bé hãy lắng nghe rồi đặt các thẻ vào đúng chỗ nhé!'),
    instructions: 'Chuyến tàu bảy ngày: tìm các ngày còn thiếu theo thứ tự Thứ Hai đến Chủ Nhật. Nhật ký ba ngày: xếp tranh hoạt động vào hôm qua, hôm nay, ngày mai.',
    stages,
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });
  if (!parsed.success) return { ok: false, errors: ['TIME_SEQUENCE_STAGE_INVALID'] };
  return { ok: true, content: parsed.data, warnings: [...warnings] };
}

const STAGE_MARK = / (?:phiên|màn)(?: thứ)? (?:\d{1,2}|một|nhất|hai|ba|bốn|tư|năm|sáu|bảy|tám|chín|mười) /gu;
/**
 * The request split per stage when it numbers them ("phiên 1 …, phiên 2 …", "màn thứ hai …"), or
 * null when it does not. Each part is read on its own: days, card count, activities and their days.
 */
export function promptStageTexts(prompt: string): string[] | null {
  const text = accentedWords(prompt);
  const starts = [...text.matchAll(STAGE_MARK)].map((match) => match.index);
  if (starts.length < 2) return null;
  return starts.map((start, i) => text.slice(start, starts[i + 1] ?? text.length));
}

/**
 * Checks the model's reading of the request against what the request says, then builds the game.
 * Days, card counts and explicit day–activity pairs are read from the request by fixed rules — per
 * stage when the request numbers its stages; the model only splits the request into stages and
 * recognises activity names.
 */
export function buildTimeSequenceGame(input: {
  prompt: string;
  draft: TimeSequenceDraft;
  pool: ActivityPool;
  random: () => number;
}): TimeSequenceBuildResult {
  const { prompt, draft, pool, random } = input;
  if (pool.length < TIME_SLOTS.length) return { ok: false, insufficient: true };
  const errors = new Set<string>();
  const warnings = new Set<string>();
  const byId = new Map(pool.map((picture) => [picture.asset.id, picture]));
  const assets = pool.map((picture) => picture.asset);
  const namedIn = (text: string) => new Set(namedAssetMatches(text, assets).map((match) => match.id));

  const parts = promptStageTexts(prompt);
  if (parts && parts.length !== draft.stages.length) return { ok: false, errors: ['TIME_SEQUENCE_STAGE_COUNT_MISMATCH'] };
  const weekDrafts = draft.stages.filter((stage) => stage.mode === 'WEEK_TRAIN');
  const diaryDrafts = draft.stages.filter((stage) => stage.mode === 'DAILY_TIMELINE');

  for (const stage of draft.stages) {
    if (stage.mode === 'WEEK_TRAIN' && new Set(stage.missingDays).size > WEEK_TRAIN_MAX_MISSING) errors.add('TIME_SEQUENCE_DAYS_INVALID');
    if (stage.mode === 'DAILY_TIMELINE') {
      if (stage.activityAssetIds.some((assetId) => !byId.has(assetId))) errors.add('TIME_SEQUENCE_UNKNOWN_ACTIVITY');
      if (new Set(stage.activityAssetIds).size !== stage.activityAssetIds.length) errors.add('TIME_SEQUENCE_DUPLICATE_ACTIVITY');
    }
  }
  if (errors.size) return { ok: false, errors: [...errors] };

  /** Day pairs and named activities that bind each stage (empty when the request does not say). */
  const stagePairs: Map<string, TimeSlot>[] = draft.stages.map(() => new Map());
  const stageNamed: Set<string>[] = draft.stages.map(() => new Set());
  const stageCards: (number | null)[] = draft.stages.map(() => null);
  /** Missing days read from the request by rule; they win over the model's reading. */
  const stageDays: (WeekDay[] | null)[] = draft.stages.map(() => null);

  if (parts) {
    // Numbered stages: each part binds its own stage.
    draft.stages.forEach((stage, i) => {
      const part = parts[i];
      const modes = promptModes(part);
      if ((modes.week && !modes.diary && stage.mode !== 'WEEK_TRAIN') || (modes.diary && !modes.week && stage.mode !== 'DAILY_TIMELINE'))
        errors.add('TIME_SEQUENCE_MODE_MISMATCH');
      if (stage.mode === 'WEEK_TRAIN') {
        const days = promptWeekDays(part);
        if (days.length > WEEK_TRAIN_MAX_MISSING) errors.add('TIME_SEQUENCE_DAYS_INVALID');
        if (days.length) stageDays[i] = days;
        stageCards[i] = promptCardCount(part);
        return;
      }
      stageNamed[i] = namedIn(part);
      stagePairs[i] = promptTimeMapping(part, pool);
      if ([...stageNamed[i]].some((assetId) => !stage.activityAssetIds.includes(assetId)))
        errors.add('TIME_SEQUENCE_REQUESTED_ACTIVITY_MISSING');
    });
  } else {
    // One request for every stage: kinds, days and activities are checked across the whole game.
    const modes = promptModes(prompt);
    const hasWeek = weekDrafts.length > 0;
    const hasDiary = diaryDrafts.length > 0;
    if ((modes.week && !hasWeek) || (modes.diary && !hasDiary) || (modes.week !== modes.diary && (modes.week ? hasDiary : hasWeek)))
      errors.add('TIME_SEQUENCE_MODE_MISMATCH');
    const namedDays = promptWeekDays(prompt);
    const drafted = new Set(weekDrafts.flatMap((stage) => stage.missingDays));
    if (namedDays.length > WEEK_TRAIN_MAX_MISSING && weekDrafts.length === 1) errors.add('TIME_SEQUENCE_DAYS_INVALID');
    // Several trains in one unnumbered request: the model splits the named days between them.
    if (
      namedDays.length &&
      weekDrafts.length > 1 &&
      (namedDays.length !== drafted.size || !namedDays.every((day) => drafted.has(day)) || weekDrafts.some((stage) => !stage.missingDays.length))
    )
      errors.add('TIME_SEQUENCE_DAYS_MISMATCH');
    const count = weekDrafts.length === 1 ? promptCardCount(prompt) : null;
    const named = namedIn(prompt);
    const used = new Set(diaryDrafts.flatMap((stage) => stage.activityAssetIds));
    if ([...named].some((assetId) => !used.has(assetId))) errors.add('TIME_SEQUENCE_REQUESTED_ACTIVITY_MISSING');
    // Day words bind activities only when the request tells a single story.
    const pairs = diaryDrafts.length === 1 ? promptTimeMapping(prompt, pool) : new Map<string, TimeSlot>();
    draft.stages.forEach((stage, i) => {
      if (stage.mode === 'WEEK_TRAIN') {
        stageCards[i] = count;
        // A single train takes exactly the days the request names.
        if (weekDrafts.length === 1 && namedDays.length) stageDays[i] = namedDays;
      }
      else {
        stageNamed[i] = named;
        stagePairs[i] = pairs;
      }
    });
  }

  draft.stages.forEach((stage, i) => {
    if (stage.mode !== 'DAILY_TIMELINE') return;
    stage.activityAssetIds.forEach((assetId, slot) => {
      const day = stagePairs[i].get(assetId);
      if (day && TIME_SLOTS[slot] !== day) errors.add('TIME_SEQUENCE_MAPPING_MISMATCH');
    });
    // Confusable activities (đọc sách / đọc sách cùng gia đình) only when the teacher asks for both.
    const pictures = stage.activityAssetIds.map((assetId) => byId.get(assetId)!);
    pictures.forEach((a, x) =>
      pictures.slice(x + 1).forEach((b) => {
        if (ambiguousActivities(a, b) && !(stageNamed[i].has(a.asset.id) && stageNamed[i].has(b.asset.id)))
          errors.add('TIME_SEQUENCE_AMBIGUOUS_ACTIVITIES');
      }),
    );
  });
  if (errors.size) return { ok: false, errors: [...errors] };

  // Turn the reading into specs; complete what the request leaves open.
  const specs: TimeSequenceStageSpec[] = [];
  for (const [i, stage] of draft.stages.entries()) {
    if (stage.mode === 'WEEK_TRAIN') {
      const days =
        stageDays[i] ?? (stage.missingDays.length ? stage.missingDays : shuffle(WEEK_DAYS, random).slice(0, DEFAULT_MISSING_DAYS));
      const cardCount = stageCards[i] ?? stage.cardCount;
      specs.push({ mode: 'WEEK_TRAIN', missingDays: WEEK_DAYS.filter((day) => days.includes(day)), ...(cardCount ? { cardCount } : {}) });
      continue;
    }
    const chosen = [...stage.activityAssetIds];
    if (chosen.length < TIME_SLOTS.length) {
      warnings.add('TIME_SEQUENCE_ACTIVITIES_COMPLETED');
      for (const picture of shuffle(pool, random)) {
        if (chosen.length === TIME_SLOTS.length) break;
        const picked = chosen.map((assetId) => byId.get(assetId)!);
        if (!chosen.includes(picture.asset.id) && !picked.some((other) => ambiguousActivities(other, picture)))
          chosen.push(picture.asset.id);
      }
      if (chosen.length < TIME_SLOTS.length) return { ok: false, insufficient: true };
    }
    specs.push({ mode: 'DAILY_TIMELINE', activities: arrangeBySlot(chosen, stagePairs[i]) });
  }

  const built = buildTimeSequenceStages(specs, { pool, random });
  if (!built.ok) return built;
  built.warnings.forEach((warning) => warnings.add(warning));
  const unavailableRequests = [...new Set(draft.unavailableRequests.map((name) => name.trim()).filter(Boolean))];
  if (unavailableRequests.length) warnings.add('TIME_SEQUENCE_ACTIVITIES_UNAVAILABLE');
  return { ok: true, content: built.content, warnings: [...warnings], unavailableRequests };
}

/**
 * Keeps every activity the request ties to a day on that day; the others fill the open days in the
 * model's order (yesterday, today, tomorrow).
 */
function arrangeBySlot(assetIds: readonly string[], pairs: ReadonlyMap<string, TimeSlot>): Record<TimeSlot, string> {
  const result: Partial<Record<TimeSlot, string>> = {};
  const rest: string[] = [];
  for (const assetId of assetIds) {
    const slot = pairs.get(assetId);
    if (slot && !result[slot]) result[slot] = assetId;
    else rest.push(assetId);
  }
  for (const slot of TIME_SLOTS) result[slot] ??= rest.shift()!;
  return result as Record<TimeSlot, string>;
}

/** Pictures of the content that are no longer ACTIVE daily activities (re-read after the model call). */
export function checkTimeSequenceContent(content: TimeSequenceContent, pool: ActivityPool): string[] {
  const ids = new Set(pool.map((picture) => picture.asset.id));
  return content.stages.flatMap((stage) =>
    stage.mode === 'DAILY_TIMELINE'
      ? stage.cards.filter((card) => !ids.has(card.assetId)).map(() => 'TIME_SEQUENCE_ACTIVITY_CHANGED')
      : [],
  );
}
