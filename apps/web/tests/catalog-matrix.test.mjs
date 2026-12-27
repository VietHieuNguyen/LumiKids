import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ACTIVITY_CATALOG, applyGameAction, createInitialState, getGameProgress } from '@lumikids/shared';
import { demoContents, demoAssetUrls } from '../src/features/game-runtime/demo-content.ts';
import { GameRuntime } from '../src/features/game-runtime/game-runtime.tsx';
import { answers } from '../../../qa/metrics/catalog-actions.mjs';

for (const {gameType} of ACTIVITY_CATALOG) {
  test('catalog renderer and completion '+gameType, () => {
    const content=demoContents[gameType];
    const html=renderToStaticMarkup(createElement(GameRuntime,{content,assetUrls:demoAssetUrls,mode:'PREVIEW'}));
    assert.doesNotMatch(html,/Nội dung trò chơi không hợp lệ/);
    assert.match(html,/Tiến độ hoàn thành/);
    let state=createInitialState(content);
    for(const action of answers(content)){
      const step=applyGameAction(content,state,action,{eventId:crypto.randomUUID(),timestamp:new Date().toISOString()});
      assert.equal(step.interaction?.result,'CORRECT');state=step.state;
    }
    assert.equal(state.completed,true);
    const progress=getGameProgress(content,state);
    assert.ok(progress.total>0);
    assert.equal(progress.correct,progress.total);
    const ignored=applyGameAction(content,state,answers(content)[0],{eventId:crypto.randomUUID(),timestamp:new Date().toISOString()});
    assert.equal(ignored.interaction,null);
    assert.equal(ignored.state,state);
  });
}

test('short exercises produce distinct validated rounds and one completion', async () => {
  const { practiceV1, gameContentSchema, shapeExample } = await import('@lumikids/shared');
  for (const type of ['CLOCK_TIME', 'SPATIAL_POSITION', 'QUANTITY_COMPARISON_CHANGE', 'SHAPE_RECOGNITION']) {
    const game = demoContents[type];
    for (const first of game.questions) {
      const input = { ...game, questions: [first] };
      if (type === 'SHAPE_RECOGNITION') input.mode = first.questionMode;
      const content = gameContentSchema.parse(practiceV1(input, 'HARD'));
      assert.equal(content.questions.length, 5);
      assert.deepEqual(content.questions[0], first);
      assert.equal(
        new Set(content.questions.map((q) => JSON.stringify([q.instruction, q.initialCount, q.targetCount])))
          .size,
        5,
        type,
      );
      if (type === 'SHAPE_RECOGNITION') {
        assert.equal(new Set(content.questions.slice(1).map(shapeExample)).size, 4);
        assert.ok(content.questions.slice(1).every(shapeExample));
      }
      let state = createInitialState(content);
      for (const action of answers(content)) {
        assert.equal(state.completed, false);
        const step = applyGameAction(content, state, action, {
          eventId: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
        });
        assert.equal(step.interaction?.result, 'CORRECT', type);
        state = step.state;
      }
      assert.equal(state.completed, true);
    }
  }
});

test('cover downloads wait for visibility, cap concurrency at four and discard cancelled work', async () => {
  const { observeThumbnail } = await import('../src/features/game-library/thumbnail-queue.ts');
  const callbacks = [];
  const initial = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = class {
    constructor(cb) {
      callbacks.push(cb);
    }
    observe() {}
    disconnect() {}
  };
  const started = [];
  const releases = [];
  const stops = Array.from({ length: 7 }, (_, i) =>
    observeThumbnail({}, async (signal) => {
      started.push(i);
      await new Promise((resolve) => {
        releases.push(resolve);
        signal.addEventListener('abort', resolve);
      });
    }),
  );
  try {
    assert.deepEqual(started, []);
    callbacks.forEach((cb) => cb([{ isIntersecting: true }]));
    assert.deepEqual(started, [0, 1, 2, 3]);
    stops[4]();
    callbacks[5]([{ isIntersecting: false }]);
    releases[0]();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(started, [0, 1, 2, 3, 6]);
    callbacks[5]([{ isIntersecting: true }]);
    stops[1]();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(started, [0, 1, 2, 3, 6, 5]);
  } finally {
    stops.forEach((stop) => stop());
    if (initial) globalThis.IntersectionObserver = initial;
    else delete globalThis.IntersectionObserver;
  }
});

test('filtered counting keeps distractors out of the answer on each round', async () => {
  const { practiceV1, countingRound, gameContentSchema } = await import('@lumikids/shared');
  const original = demoContents.COUNTING;
  const input = {
    ...original,
    schemaVersion: 2,
    countingRule: { type: 'COLOR', color: 'RED' },
    countedItemIds: original.items.slice(0, 3).map((item) => item.id),
    correctChoiceId: 'choice-3',
  };
  const content = practiceV1(gameContentSchema.parse(input), 'EASY');
  for (let i = 0; i < 3; i++) {
    const board = gameContentSchema.parse(countingRound(content, i));
    assert.equal(board.items.length, 4 - i);
    assert.equal(board.countedItemIds.length, 3 - i);
    assert.equal(board.choices.find((c) => c.id === board.correctChoiceId).value, 3 - i);
  }
});

test('practice v2 completes each generated board once without modifying authored content', async () => {
  const {createGameController} = await import('../src/features/game-runtime/model/controller.ts');
  const {practiceV2,quantityBoard,measurementAnswer} = await import('@lumikids/shared');
  const measure = demoContents.NON_STANDARD_MEASUREMENT;
  const sequence = demoContents.TIME_SEQUENCE;
  for (const input of [
    demoContents.QUANTITY,
    ...measure.stages.map(stage=>({...measure,stages:[stage]})),
    ...sequence.stages.map(stage=>({...sequence,stages:[stage]})),
  ]) {
    const original = JSON.stringify(input);
    for (const [difficulty,size] of [['EASY',3],['MEDIUM',4],['HARD',5]]) {
      let completions = 0;
      const controller = createGameController(input, {onComplete:()=>completions++},undefined,{version:2,difficulty});
      const game=controller.content;
      assert.deepEqual(game,practiceV2(input,difficulty));
      assert.equal(JSON.stringify(input),original);
      const count = game.gameType==='NON_STANDARD_MEASUREMENT'?3:size;
      if(game.gameType==='NON_STANDARD_MEASUREMENT') {
        assert.equal(new Set(game.stages.map(measurementAnswer)).size,3);
      }
      const actions=game.gameType==='QUANTITY'
        ? game.baskets.flatMap((_,i)=>answers(quantityBoard(game,i)))
        : answers(game);
      assert.equal(actions.length,count);
      if(game.gameType==='QUANTITY'){
        assert.equal(controller.dispatch(actions[1]).attemptCount,0);
        assert.equal(new Set(game.baskets.map(b=>JSON.stringify(b.requirements))).size,count);
      }
      for (const [index,action] of actions.entries()) {
        assert.equal(completions,0);
        const state=controller.dispatch(action);
        assert.equal(state.lastInteraction?.result,'CORRECT');
        assert.deepEqual(getGameProgress(game,state),{correct:index+1,total:count});
      }
      assert.equal(completions,1);
      assert.equal(controller.reset().completed,false);
    }
  }
});

test('practice v2 can vary a full tray with a single requested fruit', async () => {
  const {practiceV2, quantityBoard} = await import('@lumikids/shared');
  const base = demoContents.QUANTITY;
  const target = base.baskets[0].requirements[0].assetId;
  const fruit = base.items.find(item => item.assetId === target);
  const other = {...fruit, assetId: '00000000-0000-4000-8000-000000000098'};
  const input = {...base,
    items: Array.from({length: 10}, (_, i) => ({...(i ? other : fruit), id: 'item-' + i})),
    baskets: [{...base.baskets[0], requirements: [{assetId: target, count: 1}]}],
  };
  const game = practiceV2(input, 'HARD');
  assert.equal(game.baskets.length, 5);
  for (const i of game.baskets.keys()) assert.equal(answers(quantityBoard(game, i)).length, 1);
});

test('quantity rounds use the supplied catalog pictures for both the fruit and basket', () => {
  const content = demoContents.QUANTITY;
  assert.equal(demoAssetUrls[content.basketAssetId], '/game-demo/basket.webp');
  assert.equal(demoAssetUrls[content.items[0].assetId], '/game-demo/apple.webp');
  const assetUrls = {
    [content.basketAssetId]: 'https://example.test/custom-basket.png',
    [content.items[0].assetId]: 'https://example.test/custom-fruit.png',
  };
  const html = renderToStaticMarkup(createElement(GameRuntime, {
    content, assetUrls, mode: 'PLAY', practice: { version: 2, difficulty: 'EASY' },
  }));
  for (const url of Object.values(assetUrls)) assert.ok(html.includes(url));
  assert.doesNotMatch(html, /game-demo|child-clay/);
});
