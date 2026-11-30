import { randomUUID } from 'node:crypto';
import { WEEK_DAYS, gameContentSchema, timeSequenceStageSpec } from '@lumikids/shared';
import type { DailyTimelineStage, TimeSequenceDraft, WeekTrainStage } from '@lumikids/shared';
import type { CandidateAsset } from '@lumikids/ai-client';
import { timeSequenceOptionsSchema, quantityRequestSchema } from '@lumikids/ai-client';
import { seededRandom } from './measurement-composition.js';
import {
  activityPool,
  promptStageTexts,
  buildTimeSequenceGame,
  buildTimeSequenceStages,
  promptCardCount,
  promptTimeMapping,
  promptWeekDays,
  timelineInstruction,
  wordCount,
  MAX_TIMELINE_WORDS,
} from './time-sequence-composition.js';

const activity = (objectType: string, aliases: string[]): CandidateAsset => ({
  id: randomUUID(),
  name: aliases[0],
  objectType,
  tags: [],
  attributes: { category: 'DAILY_ACTIVITY', variant: 'NORMAL', assetSet: 'DAILY_ROUTINE_01', aliases },
});
// Same aliases as infra/asset-packs/daily-routine-01/metadata.json.
const rows = [
  activity('WAKE_UP', ['bé thức dậy', 'thức dậy', 'ngủ dậy', 'wake up']),
  activity('BRUSH_TEETH', ['bé đánh răng', 'đánh răng', 'chải răng', 'brush teeth']),
  activity('TAKE_BATH', ['bé tắm', 'tắm', 'đi tắm', 'take a bath']),
  activity('EAT_BREAKFAST', ['bé ăn sáng', 'ăn sáng', 'bữa sáng', 'eat breakfast']),
  activity('TIDY_TOYS', ['bé cất đồ chơi', 'cất đồ chơi', 'dọn đồ chơi', 'tidy up toys']),
  activity('RIDE_BICYCLE', ['bé đạp xe', 'đạp xe', 'đi xe đạp', 'ride a bicycle']),
  activity('PLAY_SOCCER', ['bé đá bóng', 'đá bóng', 'chơi bóng đá', 'play soccer']),
  activity('BUILD_BLOCKS', ['bé xếp hình', 'xếp hình', 'xếp khối', 'build blocks']),
  activity('FEED_DOG', ['bé cho chó ăn', 'cho chó ăn', 'cho cún ăn', 'feed the dog']),
  activity('WATER_PLANTS', ['bé tưới cây', 'tưới cây', 'tưới hoa', 'water the plants']),
  activity('GO_TO_SCHOOL', ['bé đi học', 'đi học', 'đến trường', 'go to school']),
  activity('READ_BOOK', ['bé đọc sách', 'đọc sách', 'xem sách', 'đọc truyện', 'read a book']),
  activity('FAMILY_READING', ['đọc sách cùng gia đình', 'đọc sách cùng bố mẹ', 'family reading']),
  activity('DRAW_PICTURE', ['bé vẽ tranh', 'vẽ tranh', 'vẽ', 'draw a picture']),
  // Not an activity picture: never in the pool.
  { ...activity('MANGO', ['quả xoài']), attributes: { category: 'FRUIT', aliases: ['quả xoài'] } },
];
const pool = activityPool(rows);
const idOf = (type: string) => rows.find((row) => row.objectType === type)!.id;
const random = () => seededRandom('0badc0de');
const week = (missingDays: string[], cardCount?: number) => ({
  mode: 'WEEK_TRAIN' as const,
  missingDays: missingDays as TimeSequenceDraft['stages'][number]['missingDays'],
  activityAssetIds: [],
  ...(cardCount ? { cardCount } : {}),
});
const diary = (...types: string[]) => ({ mode: 'DAILY_TIMELINE' as const, missingDays: [], activityAssetIds: types.map(idOf) });
const draft = (stages: TimeSequenceDraft['stages'], unavailableRequests: string[] = []): TimeSequenceDraft => ({ stages, unavailableRequests });
const build = (prompt: string, d: TimeSequenceDraft) => buildTimeSequenceGame({ prompt, draft: d, pool, random: random() });

describe('reading the request', () => {
  it('names the days, in week order, ignoring ordinals and "thứ tự"', () => {
    expect(promptWeekDays('Hãy tạo trò chơi chuyến tàu bảy ngày, trong đó thiếu ngày thứ tư và thứ sáu.')).toEqual(['WEDNESDAY', 'FRIDAY']);
    expect(promptWeekDays('Tàu lửa 7 ngày còn thiếu thứ 2 và chủ nhật')).toEqual(['MONDAY', 'SUNDAY']);
    expect(promptWeekDays('phiên thứ hai thiếu thứ ba, theo thứ tự các ngày')).toEqual(['TUESDAY']);
    expect(promptWeekDays('thiếu T7 và CN')).toEqual(['SATURDAY', 'SUNDAY']);
    expect(promptWeekDays('nhật ký ba ngày')).toEqual([]);
  });
  it('reads the number of cards in digits or words', () => {
    expect(promptCardCount('thiếu thứ 2 và chủ nhật và đưa ra cho tôi 5 đáp án')).toBe(5);
    expect(promptCardCount('cho bốn thẻ')).toBe(4);
    expect(promptCardCount('chuyến tàu bảy ngày')).toBeNull();
  });
  it('ties an activity to a day only when it is the single one named after that day word', () => {
    const pairs = promptTimeMapping('Hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé đá bóng.', pool);
    expect(pairs.get(idOf('WATER_PLANTS'))).toBe('YESTERDAY');
    expect(pairs.get(idOf('READ_BOOK'))).toBe('TODAY');
    expect(pairs.get(idOf('PLAY_SOCCER'))).toBe('TOMORROW');
    expect(promptTimeMapping('nhật ký hôm qua, hôm nay, ngày mai với tưới cây, đọc sách và đá bóng', pool).size).toBe(0);
    // The longest name wins: family reading is not "đọc sách".
    expect([...promptTimeMapping('hôm nay đọc sách cùng gia đình', pool).keys()]).toEqual([idOf('FAMILY_READING')]);
  });
});

describe('WEEK_TRAIN', () => {
  it('keeps the named missing days and builds the asked number of distinct cards', () => {
    const result = build('Tạo trò chơi Tàu lửa 7 ngày và còn thiếu 2 ngày là thứ 2 và chủ nhật và đưa ra cho tôi 5 đáp án', draft([week(['MONDAY', 'SUNDAY'])]));
    if (!result.ok) throw new Error(JSON.stringify(result));
    const stage = result.content.stages[0] as WeekTrainStage;
    expect(stage.missingDays).toEqual(['MONDAY', 'SUNDAY']);
    expect(stage.cards).toHaveLength(5);
    expect(new Set(stage.cards).size).toBe(5);
    expect(stage.cards).toEqual(expect.arrayContaining(['MONDAY', 'SUNDAY']));
    expect(stage.instruction).toBe('Bé hãy tìm Thứ Hai và Chủ Nhật để hoàn thành chuyến tàu nhé!');
    expect(gameContentSchema.safeParse(result.content).success).toBe(true);
  });
  it('defaults to the missing days + 3 cards and caps the count between the missing days and seven', () => {
    const plain = build('chuyến tàu bảy ngày thiếu thứ tư và thứ sáu', draft([week(['WEDNESDAY', 'FRIDAY'])]));
    if (!plain.ok) throw new Error('expected a game');
    expect((plain.content.stages[0] as WeekTrainStage).cards).toHaveLength(5);
    expect(plain.warnings).not.toContain('TIME_SEQUENCE_CARD_COUNT_ADJUSTED');
    const many = build('chuyến tàu thiếu thứ tư và thứ sáu, 9 đáp án', draft([week(['WEDNESDAY', 'FRIDAY'])]));
    if (!many.ok) throw new Error('expected a game');
    expect((many.content.stages[0] as WeekTrainStage).cards).toHaveLength(7);
    expect(many.warnings).toContain('TIME_SEQUENCE_CARD_COUNT_ADJUSTED');
    const few = build('chuyến tàu thiếu thứ tư và thứ sáu, 1 đáp án', draft([week(['WEDNESDAY', 'FRIDAY'])]));
    if (!few.ok) throw new Error('expected a game');
    expect((few.content.stages[0] as WeekTrainStage).cards).toEqual(expect.arrayContaining(['WEDNESDAY', 'FRIDAY']));
    expect((few.content.stages[0] as WeekTrainStage).cards).toHaveLength(2);
  });
  it('takes the days the request names even when the model reads others; six missing days leave one possible distractor', () => {
    for (const read of [['WEDNESDAY'], [], ['MONDAY', 'FRIDAY']]) {
      const result = build('Hãy tạo trò chơi chuyến tàu bảy ngày, trong đó thiếu ngày thứ tư và thứ sáu, đưa ra 5 đáp án.', draft([week(read)]));
      if (!result.ok) throw new Error(JSON.stringify(result));
      expect(result.content.stages[0]).toMatchObject({ missingDays: ['WEDNESDAY', 'FRIDAY'] });
      expect((result.content.stages[0] as WeekTrainStage).cards).toHaveLength(5);
    }
    // Two unnumbered trains: the model must split exactly the named days.
    expect(build('hai chuyến tàu thiếu thứ tư và thứ sáu', draft([week(['WEDNESDAY']), week(['MONDAY'])]))).toEqual({ ok: false, errors: ['TIME_SEQUENCE_DAYS_MISMATCH'] });
    const six = build('chuyến tàu thiếu thứ hai, thứ ba, thứ tư, thứ năm, thứ sáu, thứ bảy', draft([week(WEEK_DAYS.slice(0, 6))]));
    if (!six.ok) throw new Error('expected a game');
    expect((six.content.stages[0] as WeekTrainStage).cards).toHaveLength(7);
    expect(build('chuyến tàu', draft([week([...WEEK_DAYS])])).ok).toBe(false);
  });
  it('picks two missing days when the request names none', () => {
    const result = build('Hãy tạo trò chơi chuyến tàu bảy ngày', draft([week([])]));
    if (!result.ok) throw new Error('expected a game');
    expect((result.content.stages[0] as WeekTrainStage).missingDays).toHaveLength(2);
  });
});

describe('DAILY_TIMELINE', () => {
  const story = 'Hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé đá bóng.';
  it('maps exactly what the request tells and the voice tells it back', () => {
    const result = build(story, draft([diary('WATER_PLANTS', 'READ_BOOK', 'PLAY_SOCCER')]));
    if (!result.ok) throw new Error(JSON.stringify(result));
    const stage = result.content.stages[0] as DailyTimelineStage;
    const assetOf = (cardId: string) => stage.cards.find((card) => card.id === cardId)!.assetId;
    expect(assetOf(stage.answer.YESTERDAY)).toBe(idOf('WATER_PLANTS'));
    expect(assetOf(stage.answer.TODAY)).toBe(idOf('READ_BOOK'));
    expect(assetOf(stage.answer.TOMORROW)).toBe(idOf('PLAY_SOCCER'));
    expect(stage.instruction).toBe('Hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé sẽ đá bóng. Bé hãy xếp tranh vào đúng ngày nhé!');
    expect(stage.cards.map((card) => card.id)).not.toEqual([stage.answer.YESTERDAY, stage.answer.TODAY, stage.answer.TOMORROW]);
  });
  it('rejects a reading that moves an activity off the day the request gives it', () => {
    expect(build(story, draft([diary('READ_BOOK', 'WATER_PLANTS', 'PLAY_SOCCER')]))).toEqual({ ok: false, errors: ['TIME_SEQUENCE_MAPPING_MISMATCH'] });
  });
  it('requires every named activity, refuses unknown and confusable pictures', () => {
    expect(build(story, draft([diary('WATER_PLANTS', 'READ_BOOK', 'DRAW_PICTURE')]))).toMatchObject({ ok: false, errors: expect.arrayContaining(['TIME_SEQUENCE_REQUESTED_ACTIVITY_MISSING']) });
    expect(build('nhật ký ba ngày', draft([{ ...diary('WATER_PLANTS', 'READ_BOOK'), activityAssetIds: [idOf('WATER_PLANTS'), idOf('READ_BOOK'), idOf('MANGO')] }]))).toMatchObject({ ok: false, errors: ['TIME_SEQUENCE_UNKNOWN_ACTIVITY'] });
    // Close activities only when the teacher asks for both; the model may not add one on its own.
    expect(build('nhật ký ba ngày đọc sách, đọc sách cùng gia đình và vẽ tranh', draft([diary('READ_BOOK', 'FAMILY_READING', 'DRAW_PICTURE')])).ok).toBe(true);
    expect(build('nhật ký ba ngày đọc sách và vẽ tranh', draft([diary('READ_BOOK', 'FAMILY_READING', 'DRAW_PICTURE')]))).toMatchObject({ ok: false, errors: ['TIME_SEQUENCE_AMBIGUOUS_ACTIVITIES'] });
  });
  it('completes a diary with fewer than three activities and reports unavailable ones', () => {
    const result = build('nhật ký ba ngày với tưới cây, đọc sách và nấu ăn', draft([diary('WATER_PLANTS', 'READ_BOOK')], ['nấu ăn']));
    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(result.warnings).toEqual(expect.arrayContaining(['TIME_SEQUENCE_ACTIVITIES_COMPLETED', 'TIME_SEQUENCE_ACTIVITIES_UNAVAILABLE']));
    expect(result.unavailableRequests).toEqual(['nấu ăn']);
    const stage = result.content.stages[0] as DailyTimelineStage;
    expect(new Set(stage.cards.map((card) => card.assetId)).size).toBe(3);
  });
  it('keeps every possible story short enough to follow by ear', () => {
    const phrases = pool.map((picture) => picture.phrase).sort((a, b) => b.length - a.length);
    const longest = timelineInstruction({ YESTERDAY: phrases[0], TODAY: phrases[1], TOMORROW: phrases[2] });
    expect(wordCount(longest)).toBeLessThanOrEqual(MAX_TIMELINE_WORDS);
  });
});

describe('stages', () => {
  it('builds several stages of both kinds and checks the stated kinds', () => {
    const result = build(
      'Phiên 1 chuyến tàu thiếu thứ tư và thứ sáu, phiên 2 thiếu thứ ba và chủ nhật, phiên 3 nhật ký: hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé đá bóng',
      draft([week(['WEDNESDAY', 'FRIDAY']), week(['TUESDAY', 'SUNDAY']), diary('WATER_PLANTS', 'READ_BOOK', 'PLAY_SOCCER')]),
    );
    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(result.content.stages.map((stage) => [stage.id, stage.mode])).toEqual([
      ['s1', 'WEEK_TRAIN'],
      ['s2', 'WEEK_TRAIN'],
      ['s3', 'DAILY_TIMELINE'],
    ]);
    expect(build('chuyến tàu thiếu thứ tư', draft([diary('WATER_PLANTS', 'READ_BOOK', 'PLAY_SOCCER')]))).toMatchObject({ ok: false, errors: expect.arrayContaining(['TIME_SEQUENCE_MODE_MISMATCH']) });
  });
  it('rebuilds edited stages without touching the others (add, edit, remove, reorder)', () => {
    const first = build(
      'chuyến tàu thiếu thứ tư và thứ sáu; nhật ký: hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé đá bóng',
      draft([week(['WEDNESDAY', 'FRIDAY']), diary('WATER_PLANTS', 'READ_BOOK', 'PLAY_SOCCER')]),
    );
    if (!first.ok) throw new Error('expected a game');
    const specs = first.content.stages.map(timeSequenceStageSpec);
    // Reorder, edit nothing: identical stages.
    const reordered = buildTimeSequenceStages([specs[1], specs[0]], { pool, random: seededRandom('ffff0000') });
    if (!reordered.ok) throw new Error('expected a game');
    expect(reordered.content.stages).toEqual([first.content.stages[1], first.content.stages[0]]);
    // Add a week stage, edit nothing else.
    const added = buildTimeSequenceStages([...specs, { mode: 'WEEK_TRAIN', missingDays: ['MONDAY'], cardCount: 3 }], { pool, random: seededRandom('ffff0001') });
    if (!added.ok) throw new Error('expected a game');
    expect(added.content.stages.slice(0, 2)).toEqual(first.content.stages);
    expect(added.content.stages[2]).toMatchObject({ id: 's3', mode: 'WEEK_TRAIN', missingDays: ['MONDAY'] });
    // Duplicate ids and an unknown picture are refused.
    expect(buildTimeSequenceStages([specs[0], specs[0]], { pool, random: random() }).ok).toBe(false);
    expect(
      buildTimeSequenceStages([{ mode: 'DAILY_TIMELINE', activities: { YESTERDAY: idOf('MANGO'), TODAY: idOf('READ_BOOK'), TOMORROW: idOf('PLAY_SOCCER') } }], { pool, random: random() }),
    ).toEqual({ ok: false, errors: ['TIME_SEQUENCE_UNKNOWN_ACTIVITY'] });
  });
  it('accepts edited stages only for TIME_SEQUENCE requests, without a difficulty', () => {
    const stages = [{ mode: 'WEEK_TRAIN', missingDays: ['MONDAY'] }];
    expect(timeSequenceOptionsSchema.safeParse({ stages }).success).toBe(true);
    expect(timeSequenceOptionsSchema.safeParse({ stages, difficulty: 'EASY' }).success).toBe(false);
    expect(timeSequenceOptionsSchema.safeParse({ stages: [] }).success).toBe(false);
    const request = { gameType: 'TIME_SEQUENCE', prompt: 'Thứ tự thời gian', timeSequence: { stages } };
    expect(quantityRequestSchema.safeParse(request).success).toBe(true);
    expect(quantityRequestSchema.safeParse({ gameType: 'TIME_SEQUENCE', prompt: 'chuyến tàu bảy ngày' }).success).toBe(true);
    expect(quantityRequestSchema.safeParse({ ...request, gameType: 'COUNTING' }).success).toBe(false);
  });
  it('needs at least three activity pictures', () => {
    expect(buildTimeSequenceGame({ prompt: 'nhật ký', draft: draft([diary('WATER_PLANTS')]), pool: pool.slice(0, 2), random: random() })).toEqual({ ok: false, insufficient: true });
  });
});

describe('numbered stages (phiên 1, phiên 2 …) are read one by one', () => {
  const assetOf = (stage: DailyTimelineStage, slot: 'YESTERDAY' | 'TODAY' | 'TOMORROW') =>
    stage.cards.find((card) => card.id === stage.answer[slot])!.assetId;

  it('splits the request per stage', () => {
    expect(promptStageTexts('Phiên 1 chuyến tàu thiếu thứ hai; phiên 2 nhật ký. Màn thứ ba là hôm qua bé đi học')).toHaveLength(3);
    expect(promptStageTexts('chuyến tàu thiếu thứ hai và chủ nhật')).toBeNull();
  });

  it('two diaries may reuse an activity on different days, and the teacher may ask for close activities', () => {
    const prompt =
      'Hãy tạo trò chơi nhật ký ba ngày: phiên 1 là hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé đá bóng. Phiên 2 là hôm qua bé chơi bóng, hôm nay bé đọc sách, ngày mai bé đọc sách cùng gia đình';
    const result = build(prompt, draft([diary('WATER_PLANTS', 'READ_BOOK', 'PLAY_SOCCER'), diary('PLAY_SOCCER', 'READ_BOOK', 'FAMILY_READING')]));
    if (!result.ok) throw new Error(JSON.stringify(result));
    const [first, second] = result.content.stages as DailyTimelineStage[];
    expect(assetOf(first, 'TOMORROW')).toBe(idOf('PLAY_SOCCER'));
    expect(assetOf(second, 'YESTERDAY')).toBe(idOf('PLAY_SOCCER'));
    expect(assetOf(second, 'TOMORROW')).toBe(idOf('FAMILY_READING'));
    expect(second.instruction).toContain('ngày mai bé sẽ đọc sách cùng gia đình');
    // A day word still binds within its own stage.
    expect(build(prompt, draft([diary('READ_BOOK', 'WATER_PLANTS', 'PLAY_SOCCER'), diary('PLAY_SOCCER', 'READ_BOOK', 'FAMILY_READING')]))).toEqual({ ok: false, errors: ['TIME_SEQUENCE_MAPPING_MISMATCH'] });
  });

  it('mixes a train, a listed diary and a told diary; an activity listed in one stage may sit on another day in the next', () => {
    const prompt =
      'Phiên 1 chuyến tàu thiếu thứ hai và chủ nhật; phiên 2 nhật ký ba ngày với đánh răng, đi học, xếp hình. Phiên 3 là hôm qua bé đi học, hôm nay bé đá bóng, ngày mai bé đọc sách cùng gia đình';
    const result = build(
      prompt,
      draft([week(['MONDAY', 'SUNDAY']), diary('BRUSH_TEETH', 'GO_TO_SCHOOL', 'BUILD_BLOCKS'), diary('GO_TO_SCHOOL', 'PLAY_SOCCER', 'FAMILY_READING')]),
    );
    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(result.content.stages.map((stage) => stage.mode)).toEqual(['WEEK_TRAIN', 'DAILY_TIMELINE', 'DAILY_TIMELINE']);
    expect((result.content.stages[0] as WeekTrainStage).missingDays).toEqual(['MONDAY', 'SUNDAY']);
    expect(assetOf(result.content.stages[1] as DailyTimelineStage, 'TODAY')).toBe(idOf('GO_TO_SCHOOL'));
    expect(assetOf(result.content.stages[2] as DailyTimelineStage, 'YESTERDAY')).toBe(idOf('GO_TO_SCHOOL'));
  });

  it('checks days and card counts per train, the kind of each stage, and the number of stages', () => {
    const prompt = 'Phiên 1 chuyến tàu thiếu thứ tư và thứ sáu, 4 đáp án. Phiên 2 chuyến tàu thiếu thứ ba và chủ nhật, 6 đáp án';
    const result = build(prompt, draft([week(['WEDNESDAY', 'FRIDAY']), week(['TUESDAY', 'SUNDAY'])]));
    if (!result.ok) throw new Error(JSON.stringify(result));
    expect((result.content.stages as WeekTrainStage[]).map((stage) => stage.cards.length)).toEqual([4, 6]);
    // Each train takes the days of its own part, whatever the model read.
    const swapped = build(prompt, draft([week(['WEDNESDAY', 'SUNDAY']), week(['TUESDAY', 'FRIDAY'])]));
    if (!swapped.ok) throw new Error(JSON.stringify(swapped));
    expect((swapped.content.stages as WeekTrainStage[]).map((stage) => stage.missingDays)).toEqual([['WEDNESDAY', 'FRIDAY'], ['TUESDAY', 'SUNDAY']]);
    expect(build(prompt, draft([week(['WEDNESDAY', 'FRIDAY'])]))).toEqual({ ok: false, errors: ['TIME_SEQUENCE_STAGE_COUNT_MISMATCH'] });
    expect(
      build('Phiên 1 chuyến tàu thiếu thứ tư. Phiên 2 nhật ký: hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé đá bóng', draft([week(['WEDNESDAY']), week(['FRIDAY'])])),
    ).toMatchObject({ ok: false, errors: expect.arrayContaining(['TIME_SEQUENCE_MODE_MISMATCH']) });
  });
});
