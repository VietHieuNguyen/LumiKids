// Synthetic data only. Stable IDs make UI, API and DB evidence easy to correlate.
export const ids = {
  asset: '71aa17ec-2380-4f39-9229-045322b692d7',
  classroom: '71000000-0000-4000-8000-000000000001',
  inviteClass: '71000000-0000-4000-8000-000000000002',
  freshChild: '71000000-0000-4000-8000-000000000011',
  evidenceChild: '71000000-0000-4000-8000-000000000012',
  countingChild: '71000000-0000-4000-8000-000000000015',
  familyCounting: '71000000-0000-4000-8000-000000000024',
  familyChild: '71000000-0000-4000-8000-000000000013',
  joinChild: '71000000-0000-4000-8000-000000000014',
  clock: '71000000-0000-4000-8000-000000000021',
  clockOther: '71000000-0000-4000-8000-000000000022',
  familyClock: '71000000-0000-4000-8000-000000000023',
  freshAssignment: '71000000-0000-4000-8000-000000000031',
  evidenceAssignment: '71000000-0000-4000-8000-000000000032',
};
export const clockContent = {
  schemaVersion: 1, gameType: 'CLOCK_TIME', instruction: 'Chỉnh đồng hồ theo yêu cầu.',
  questions: Array.from({ length: 5 }, (_, i) => ({
    id: `q${i + 1}`, hour: i + 1, minute: 0, start: { hour: i + 2, minute: 0 },
    instruction: `Chỉnh về ${i + 1} giờ đúng.`,
  })),
  completionRule: 'ALL_QUESTIONS_COMPLETED',
};
export const countingContent = {
  schemaVersion: 2, gameType: 'COUNTING', instruction: 'Đếm 2 quả bóng đỏ.',
  items: [{ id: 'ball-1', assetId: ids.asset }, { id: 'ball-2', assetId: ids.asset }],
  countingRule: { type: 'ALL' }, countedItemIds: ['ball-1', 'ball-2'],
  choices: [{ id: 'one', value: 1 }, { id: 'two', value: 2 }, { id: 'three', value: 3 }],
  correctChoiceId: 'two', completionRule: 'CORRECT_CHOICE',
};
export const lessonText = {
  objectives: 'Trẻ nhận biết thời gian và chỉnh đúng kim đồng hồ.',
  preparation: 'Chuẩn bị đồng hồ và máy tính cho trẻ.',
  evaluation: 'Quan sát trẻ chỉnh kim giờ và ghi nhận tiến bộ.',
  rewrite: 'Trẻ nói được giờ đúng và tự chỉnh kim giờ qua hoạt động khám phá.',
};
export const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
