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
