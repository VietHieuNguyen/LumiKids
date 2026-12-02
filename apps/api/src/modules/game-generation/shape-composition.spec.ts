import { SHAPE_OPTION_COUNT, shapeAnswer } from '@lumikids/shared';
import type { ShapeRecognitionContent, ShapeRecognitionDraft } from '@lumikids/shared';
import type { CandidateAsset } from '@lumikids/ai-client';
import { seededRandom } from './measurement-composition.js';
import {
  buildShapeGame,
  checkShapeContent,
  composeShapePickGame,
  mentionsShape,
  mixQuestions,
  namedObjectIds,
  promptShapeMode,
  shapeOptionShapes,
  shapePool,
  usableShapeObjects,
} from './shape-composition.js';

let next = 0;
const asset = (
  objectType: string,
  shape: string,
  dimension: '2D' | '3D',
  aliases: string[],
  fidelity = 'EXACT',
  category = 'OBJECT',
): CandidateAsset => ({
  id: `00000000-0000-4000-8000-${String(++next).padStart(12, '0')}`,
  name: aliases[0],
  objectType,
  tags: [],
  attributes: { category, shape, shapeDimension: dimension, shapeFidelity: fidelity, aliases, variant: 'NORMAL' },
});
const standard = (shape: string, dimension: '2D' | '3D', name: string) =>
  asset(dimension === '2D' ? 'SHAPE' : shape, shape, dimension, [name], 'EXACT', 'SHAPE');

// Mirrors the SHAPES_01 pack (Chỉ số 45).
const library = [
  standard('CIRCLE', '2D', 'hình tròn'),
  standard('SQUARE', '2D', 'hình vuông'),
  standard('TRIANGLE', '2D', 'hình tam giác'),
  standard('RECTANGLE', '2D', 'hình chữ nhật'),
  standard('SPHERE', '3D', 'khối cầu'),
  standard('CUBE', '3D', 'khối lập phương'),
  standard('CYLINDER', '3D', 'khối trụ'),
  standard('RECTANGULAR_PRISM', '3D', 'khối hộp chữ nhật'),
  standard('CONE', '3D', 'khối nón'),
  asset('WALL_CLOCK', 'CIRCLE', '2D', ['đồng hồ', 'đồng hồ treo tường', 'wall clock']),
  asset('PLATE', 'CIRCLE', '2D', ['đĩa', 'cái đĩa', 'đĩa tròn', 'plate']),
  asset('WINDOW', 'SQUARE', '2D', ['cửa sổ', 'cửa sổ vuông', 'window']),
  asset('CRACKER', 'SQUARE', '2D', ['bánh quy', 'bánh quy vuông', 'cracker']),
  asset('DOOR', 'RECTANGLE', '2D', ['cánh cửa', 'cửa', 'cửa ra vào', 'door']),
  asset('ENVELOPE', 'RECTANGLE', '2D', ['phong bì', 'envelope']),
  asset('PIZZA', 'CIRCLE', '2D', ['bánh pizza', 'pizza', 'bánh pizza tròn']),
  asset('PIZZA_SLICE', 'TRIANGLE', '2D', ['miếng pizza', 'lát pizza', 'pizza slice'], 'APPROXIMATE'),
  asset('ROAD_SIGN', 'TRIANGLE', '2D', ['biển báo', 'biển báo tam giác', 'road sign'], 'PART'),
  asset('GIFT_BOX', 'SQUARE', '2D', ['hộp quà', 'món quà', 'gift box'], 'PART'),
  asset('SOCCER_BALL', 'SPHERE', '3D', ['quả bóng đá', 'bóng đá', 'quả bóng', 'soccer ball']),
  asset('GLOBE', 'SPHERE', '3D', ['quả địa cầu', 'địa cầu', 'globe'], 'PART'),
  asset('RUBIK_CUBE', 'CUBE', '3D', ['khối rubik', 'rubik']),
  asset('ICE_CUBE', 'CUBE', '3D', ['viên nước đá', 'nước đá', 'ice cube']),
  asset('DRINK_CAN', 'CYLINDER', '3D', ['lon nước ngọt', 'lon nước', 'drink can']),
  asset('TIN_CAN', 'CYLINDER', '3D', ['lon thiếc', 'tin can']),
  asset('SHOE_BOX', 'RECTANGULAR_PRISM', '3D', ['hộp giày', 'hộp đựng giày', 'shoe box']),
  asset('BRICK', 'RECTANGULAR_PRISM', '3D', ['viên gạch', 'gạch', 'brick']),
  asset('PARTY_HAT', 'CONE', '3D', ['mũ sinh nhật', 'nón sinh nhật', 'party hat']),
  // Broken metadata never takes part: dimension disagrees with the shape.
  asset('BROKEN', 'CUBE', '2D', ['hộp lạ']),
];
const pool = shapePool(library);
const idOf = (objectType: string) => library.find((a) => a.objectType === objectType)!.id;
const random = () => seededRandom('0badc0de');
const draft = (overrides: Partial<ShapeRecognitionDraft>): ShapeRecognitionDraft => ({
  mode: 'FLAT_SHAPE',
  objectAssetIds: [],
  unavailableRequests: [],
  ...overrides,
});
const build = (prompt: string, d: ShapeRecognitionDraft) =>
  buildShapeGame({ prompt, draft: d, pool, random: random() });
const game = (result: ReturnType<typeof build>): ShapeRecognitionContent => {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.content;
};

const FLAT_PROMPT =
  'Bạn hãy tạo cho tôi một trò chơi giúp trẻ xác định hình phẳng của những đồ vật quen thuộc như đồng hồ treo tường, đĩa tròn, cửa sổ, cánh cửa, miếng pizza, biển báo tam giác và bánh quy. Trẻ quan sát từng đồ vật và chọn hình phẳng tương ứng gồm hình tròn, hình vuông, hình tam giác hoặc hình chữ nhật.';
const SOLID_PROMPT =
  'Bạn hãy tạo cho tôi một trò chơi giúp trẻ nhận biết hình khối thông qua những đồ vật quen thuộc như quả bóng, xúc xắc, khối Rubik, lon nước ngọt, hộp đựng giày, viên gạch và mũ sinh nhật. Trẻ quan sát từng đồ vật và chọn hình khối tương ứng gồm khối cầu, khối lập phương, khối trụ, khối hộp chữ nhật hoặc khối nón.';
const MIXED_PROMPT =
  'Bạn hãy tạo cho tôi một trò chơi giúp trẻ nhận biết cả hình phẳng và hình khối thông qua các đồ vật quen thuộc như đồng hồ, cánh cửa, miếng pizza, quả bóng, xúc xắc, lon nước ngọt, khối Rubik và hộp đựng giày. Hãy trộn các câu hỏi hình phẳng và hình khối trong cùng một trò chơi.';

describe('shape pool and request reading', () => {
  it('keeps standard shapes as options and verified everyday objects as questions', () => {
    expect([...pool.standards.keys()].sort()).toEqual(
      ['CIRCLE', 'CONE', 'CUBE', 'CYLINDER', 'RECTANGLE', 'RECTANGULAR_PRISM', 'SPHERE', 'SQUARE', 'TRIANGLE'],
    );
    expect(pool.objects.map((p) => p.asset.objectType)).not.toContain('BROKEN');
    expect(pool.objects.map((p) => p.asset.objectType)).not.toContain('SHAPE');
  });

  it('reads the mode from the three suggested prompts and nothing from a neutral one', () => {
    expect(promptShapeMode(FLAT_PROMPT)).toBe('FLAT_SHAPE');
    expect(promptShapeMode(SOLID_PROMPT)).toBe('SOLID_SHAPE');
    expect(promptShapeMode(MIXED_PROMPT)).toBe('MIXED');
    expect(promptShapeMode('Tạo trò chơi về đồng hồ và quả bóng')).toBeNull();
  });

  it('finds named objects, the longest name winning (cửa sổ is not the door, miếng pizza is the slice)', () => {
    const named = namedObjectIds(FLAT_PROMPT, pool.objects).map((id) => library.find((a) => a.id === id)!.objectType);
    expect(named).toEqual(['WALL_CLOCK', 'PLATE', 'WINDOW', 'DOOR', 'PIZZA_SLICE', 'ROAD_SIGN', 'CRACKER']);
    const solid = namedObjectIds(SOLID_PROMPT, pool.objects).map((id) => library.find((a) => a.id === id)!.objectType);
    expect(solid).toEqual(['SOCCER_BALL', 'RUBIK_CUBE', 'DRINK_CAN', 'SHOE_BOX', 'BRICK', 'PARTY_HAT']);
  });
});

describe('buildShapeGame', () => {
  const flatIds = ['WALL_CLOCK', 'PLATE', 'WINDOW', 'DOOR', 'PIZZA_SLICE', 'ROAD_SIGN', 'CRACKER'].map(idOf);
  const signFocus = [{ objectAssetId: idOf('ROAD_SIGN'), text: 'mặt biển báo' }];

  it('asks one question per named object with answers from metadata', () => {
    const result = build(FLAT_PROMPT, draft({ objectAssetIds: flatIds, objectFocus: signFocus, unavailableRequests: [] }));
    const content = game(result);
    expect(content.mode).toBe('FLAT_SHAPE');
    expect(content.questions.map((q) => q.objectAssetId)).toEqual(flatIds);
    for (const question of content.questions) {
      const object = library.find((a) => a.id === question.objectAssetId)!;
      expect(shapeAnswer(question)).toBe(object.attributes.shape);
      expect(question.options).toHaveLength(SHAPE_OPTION_COUNT);
      expect(mentionsShape(question.instruction)).toBe(false);
    }
    const sign = content.questions.find((q) => q.objectAssetId === idOf('ROAD_SIGN'))!;
    expect(sign.focus).toBe('mặt biển báo');
    expect(sign.instruction).toContain('mặt biển báo');
    // A sign on a pole never offers the pole's shape; a slice with a curved crust never offers a circle.
    expect(sign.options.map((o) => o.shape)).not.toContain('RECTANGLE');
    const slice = content.questions.find((q) => q.objectAssetId === idOf('PIZZA_SLICE'))!;
    expect(slice.options.map((o) => o.shape)).not.toContain('CIRCLE');
    expect(slice.instruction).toContain('gần giống');
  });

  it('sends rule breaks back to the model as codes', () => {
    expect(build(FLAT_PROMPT, draft({ mode: 'MIXED', objectAssetIds: flatIds, objectFocus: signFocus }))).toEqual({
      ok: false,
      errors: ['SHAPE_MODE_MISMATCH'],
    });
    expect(build(FLAT_PROMPT, draft({ objectAssetIds: flatIds.slice(1), objectFocus: signFocus }))).toMatchObject({
      errors: ['SHAPE_REQUESTED_OBJECT_MISSING'],
    });
    expect(build(FLAT_PROMPT, draft({ objectAssetIds: flatIds }))).toMatchObject({ errors: ['SHAPE_FOCUS_INVALID'] });
    expect(
      build(FLAT_PROMPT, draft({ objectAssetIds: flatIds, objectFocus: [{ objectAssetId: idOf('ROAD_SIGN'), text: 'phần tam giác' }] })),
    ).toMatchObject({ errors: ['SHAPE_FOCUS_INVALID'] });
    // An unclear picture the teacher did not name is never picked by the model.
    expect(
      build('Trò chơi hình phẳng', draft({ objectAssetIds: [idOf('GIFT_BOX')], objectFocus: [{ objectAssetId: idOf('GIFT_BOX'), text: 'mặt trước hộp quà' }] })),
    ).toMatchObject({ errors: ['SHAPE_UNCLEAR_OBJECT_NOT_REQUESTED'] });
    expect(build('Trò chơi hình phẳng', draft({ objectAssetIds: [idOf('PLATE'), idOf('PLATE')] }))).toMatchObject({
      errors: ['SHAPE_DUPLICATE_OBJECT'],
    });
  });

  it('defaults to six clear questions when nothing is named, or the number written', () => {
    const content = game(build('Tạo trò chơi hình phẳng cho bé', draft({ objectAssetIds: [idOf('PLATE')] })));
    expect(content.questions).toHaveLength(6);
    expect(content.questions[0].objectAssetId).toBe(idOf('PLATE'));
    const exact = new Set(pool.objects.filter((p) => p.fidelity === 'EXACT').map((p) => p.asset.id));
    expect(content.questions.every((q) => exact.has(q.objectAssetId))).toBe(true);
    expect(content.questions.every((q) => q.questionMode === 'FLAT_SHAPE')).toBe(true);
    const three = game(build('Tạo trò chơi hình khối 3 câu', draft({ mode: 'SOLID_SHAPE', requestedQuestionCount: 3, objectAssetIds: [] })));
    expect(three.questions).toHaveLength(3);
  });

  it('builds one mixed list with both kinds, keeps unavailable names as a warning only', () => {
    const ids = ['WALL_CLOCK', 'DOOR', 'PIZZA_SLICE', 'SOCCER_BALL', 'DRINK_CAN', 'RUBIK_CUBE', 'SHOE_BOX'].map(idOf);
    const result = build(MIXED_PROMPT, draft({ mode: 'MIXED', objectAssetIds: ids, unavailableRequests: ['xúc xắc'] }));
    if (!result.ok) throw new Error('expected a game');
    expect(result.warnings).toContain('SHAPE_OBJECTS_UNAVAILABLE');
    expect(result.unavailableRequests).toEqual(['xúc xắc']);
    const modes = result.content.questions.map((q) => q.questionMode);
    expect(new Set(modes).size).toBe(2);
    expect(result.content.questions.map((q) => q.objectAssetId).sort()).toEqual([...ids].sort());
    for (const q of result.content.questions)
      expect(q.options.every((o) => (q.questionMode === 'FLAT_SHAPE') === ['CIRCLE', 'SQUARE', 'TRIANGLE', 'RECTANGLE'].includes(o.shape))).toBe(true);
  });

  it('completes a MIXED request naming only one kind with one question of the other kind', () => {
    const result = build('Trò chơi hình phẳng và hình khối về đồng hồ', draft({ mode: 'MIXED', objectAssetIds: [idOf('WALL_CLOCK')] }));
    if (!result.ok) throw new Error('expected a game');
    expect(result.warnings).toContain('SHAPE_MIXED_COMPLETED');
    expect(new Set(result.content.questions.map((q) => q.questionMode)).size).toBe(2);
  });

  it('skips a named unclear picture when no clear options remain, never replacing it', () => {
    // Only CIRCLE and RECTANGLE pictures: a sign on a pole cannot avoid offering the pole's shape.
    const narrow = {
      objects: pool.objects,
      standards: new Map([...pool.standards].filter(([shape]) => shape === 'TRIANGLE' || shape === 'RECTANGLE' || shape === 'CIRCLE')),
    };
    const result = buildShapeGame({
      prompt: 'Trò chơi hình phẳng về biển báo và đồng hồ',
      draft: draft({ objectAssetIds: [idOf('ROAD_SIGN'), idOf('WALL_CLOCK')], objectFocus: signFocus }),
      pool: narrow,
      random: random(),
    });
    if (!result.ok) throw new Error('expected a game');
    expect(result.warnings).toContain('SHAPE_OBJECTS_SKIPPED');
    expect(result.content.questions.map((q) => q.objectAssetId)).toEqual([idOf('WALL_CLOCK')]);
  });

  it('reports a library that cannot support the request', () => {
    const empty = { objects: pool.objects.filter((p) => p.questionMode === 'SOLID_SHAPE'), standards: pool.standards };
    expect(
      buildShapeGame({ prompt: 'Trò chơi hình phẳng', draft: draft({}), pool: empty, random: random() }),
    ).toEqual({ ok: false, insufficient: true });
  });

  it('final check rejects an answer whose metadata changed', () => {
    const content = game(build('Trò chơi hình phẳng', draft({ objectAssetIds: [idOf('PLATE')] })));
    expect(checkShapeContent(content, pool)).toEqual([]);
    const plate = library.find((a) => a.objectType === 'PLATE')!;
    const edited = shapePool(library.map((a) => (a === plate ? { ...a, attributes: { ...a.attributes, shape: 'SQUARE' } } : a)));
    expect(checkShapeContent(content, edited)).toContain('SHAPE_ANSWER_CHANGED');
  });
});

describe('options', () => {
  const picture = (type: string) => pool.objects.find((p) => p.asset.objectType === type)!;
  const flat = ['CIRCLE', 'SQUARE', 'TRIANGLE', 'RECTANGLE'] as const;
  it('always offers three distinct shapes of the group, the answer among them', () => {
    for (let seed = 0; seed < 30; seed++) {
      const options = shapeOptionShapes(picture('WINDOW'), flat, seededRandom(seed.toString(16).padStart(8, '0')))!;
      expect(options).toHaveLength(3);
      expect(new Set(options).size).toBe(3);
      expect(options).toContain('SQUARE');
    }
  });
  it('never offers a lookalike for a picture that only partly or roughly has the shape', () => {
    for (let seed = 0; seed < 30; seed++) {
      const r = seededRandom(seed.toString(16).padStart(8, '0'));
      expect(shapeOptionShapes(picture('ROAD_SIGN'), flat, r)).not.toContain('RECTANGLE');
      expect(shapeOptionShapes(picture('PIZZA_SLICE'), flat, r)).not.toContain('CIRCLE');
    }
  });
  it('mixes a list so that no three questions in a row share a kind when it can be avoided', () => {
    const items = ['F', 'F', 'F', 'F', 'S', 'S', 'S'].map((kind, i) => ({
      i,
      questionMode: kind === 'F' ? ('FLAT_SHAPE' as const) : ('SOLID_SHAPE' as const),
    }));
    for (let seed = 0; seed < 30; seed++) {
      const mixed = mixQuestions(items, seededRandom(seed.toString(16).padStart(8, '0')));
      expect(mixed).toHaveLength(7);
      for (let i = 2; i < mixed.length; i++)
        expect(
          mixed[i].questionMode === mixed[i - 1].questionMode && mixed[i].questionMode === mixed[i - 2].questionMode,
        ).toBe(false);
    }
  });
});

describe('composeShapePickGame (deterministic picker)', () => {
  it('lists only everyday objects with enough clear shape options', () => {
    const usable = usableShapeObjects(pool);
    expect(usable.length).toBeGreaterThan(0);
    expect(usable.every((item) => item.asset.attributes.category !== 'SHAPE')).toBe(true);
    const narrow = {
      objects: pool.objects,
      standards: new Map([...pool.standards].filter(([shape]) => shape === 'TRIANGLE' || shape === 'RECTANGLE' || shape === 'CIRCLE')),
    };
    expect(usableShapeObjects(narrow).some((item) => item.asset.objectType === 'ROAD_SIGN')).toBe(false);
  });

  it('composes FLAT_SHAPE, SOLID_SHAPE, and MIXED games including PART-fidelity defaults without shape hints', () => {
    const flat = composeShapePickGame({
      options: { mode: 'FLAT_SHAPE', objectAssetIds: [idOf('WALL_CLOCK'), idOf('ROAD_SIGN')] },
      pool,
      random: random(),
    });
    expect(flat.mode).toBe('FLAT_SHAPE');
    expect(flat.questions).toHaveLength(2);
    const signQ = flat.questions.find((q) => q.objectAssetId === idOf('ROAD_SIGN'))!;
    expect(signQ.focus).toBeTruthy();
    expect(mentionsShape(signQ.focus!)).toBe(false);
    expect(checkShapeContent(flat, pool)).toEqual([]);

    const mixed = composeShapePickGame({
      options: { mode: 'MIXED', objectAssetIds: [idOf('WALL_CLOCK'), idOf('SOCCER_BALL'), idOf('WINDOW'), idOf('RUBIK_CUBE')] },
      pool,
      random: random(),
    });
    expect(mixed.mode).toBe('MIXED');
    expect(new Set(mixed.questions.map((q) => q.questionMode)).size).toBe(2);
    expect(checkShapeContent(mixed, pool)).toEqual([]);
  });

  it('rejects mode mismatches, single-kind MIXED with 2+ items, and unknown IDs', () => {
    expect(() =>
      composeShapePickGame({
        options: { mode: 'FLAT_SHAPE', objectAssetIds: [idOf('SOCCER_BALL')] },
        pool,
        random: random(),
      }),
    ).toThrow(expect.objectContaining({ publicCode: 'SHAPE_PICK_INVALID' }));

    expect(() =>
      composeShapePickGame({
        options: { mode: 'MIXED', objectAssetIds: [idOf('WALL_CLOCK'), idOf('WINDOW')] },
        pool,
        random: random(),
      }),
    ).toThrow(expect.objectContaining({ publicCode: 'SHAPE_PICK_INVALID' }));

    expect(() =>
      composeShapePickGame({
        options: { mode: 'FLAT_SHAPE', objectAssetIds: ['00000000-0000-4000-8000-999999999999'] },
        pool,
        random: random(),
      }),
    ).toThrow(expect.objectContaining({ publicCode: 'SHAPE_PICK_INVALID' }));
  });
});
