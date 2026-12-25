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
