// Answer script independent of the runtime evaluator. Expected answers come from the fixture.
export function answers(c) {
  const act=(actionType, sourceId, extra={})=>({actionType,sourceId,...extra});
  switch(c.gameType) {
    case 'COUNTING':
      // The landing fixture has four, three and two apples in its successive rounds.
      if (c.roundCount) return ['q0-choice-1', 'q1-choice-2', 'q2-choice-0'].map(id=>act('SELECT_CHOICE', id));
      return [act('SELECT_CHOICE',c.correctChoiceId)];
    case 'MATCHING': return c.pairs.map(p=>act('MATCH_DROP',p.sourceId,{targetId:p.targetId}));
    case 'CLASSIFICATION': return c.items.map(i=>act('CLASSIFY_DROP',i.id,{targetId:i.correctGroupId ?? i.correctGroupIds[0]}));
    case 'PATTERN': return c.sequences.map(s=>act('FILL_PATTERN',s.id,{targetId:s.correctItemId}));
    case 'QUANTITY': {
      const used=new Set();
      return c.baskets.map(b=>{
        const itemIds=b.requirements.flatMap(r=>c.items.filter(i=>i.assetId===r.assetId&&!used.has(i.id)).slice(0,r.count).map(i=>{used.add(i.id);return i.id;}));
        return act('CONFIRM_QUANTITY_BASKET',b.id,{itemIds});
      });
    }
    case 'QUANTITY_COMPARISON_CHANGE': return c.questions.map(q=>q.mode==='COMPARE'
      ? act('COMPARE_QUANTITIES',q.id,{targetId:q.initialCount<q.targetCount?'LT':q.initialCount>q.targetCount?'GT':'EQ'})
      : act('CONFIRM_QUANTITY_CHANGE',q.id,{count:q.targetCount}));
    case 'NON_STANDARD_MEASUREMENT': return c.stages.map(s=>act('CONFIRM_MEASUREMENT',s.id,{adjustmentCount:s.units??s.capacityCups,selectedAnswer:s.units??s.capacityCups,...(s.kind==='CAPACITY'?{pours:{pouredCups:s.capacityCups,overflowCount:0,resetCount:0}}:{blocks:Array.from({length:s.units},(_,i)=>({along:i,across:0}))})}));
    case 'SHAPE_RECOGNITION': return c.questions.map(q=>act('SELECT_SHAPE',q.id,{targetId:q.correctOptionId}));
    case 'SPATIAL_POSITION': return c.questions.map(q=>act('CONFIRM_SPATIAL_POSITION',q.id,{zoneId:q.zoneId}));
    case 'CLOCK_TIME': return c.questions.map(q=>act('SET_CLOCK',q.id,{hands:{hour:q.hour%12,minute:q.minute},adjustmentCount:1}));
    case 'TIME_SEQUENCE': return c.stages.map(s=>act('CONFIRM_TIME_SEQUENCE',s.id,{placements:s.mode==='WEEK_TRAIN'?s.missingDays.map(d=>({slotId:d,cardId:d})):Object.entries(s.answer).map(([slotId,cardId])=>({slotId,cardId}))}));
    default: throw Error('Unsupported game '+c.gameType);
  }
}
