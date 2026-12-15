const { classId, childId, open, limit, versionId, expired, closed, home, future } = require('./ids.json'),
  { randomUUID } = require('node:crypto'),
  assert = require('node:assert/strict');
const tc = '/teacher/classrooms/' + classId,
  person = tc + '/children/' + childId,
  notes = person + '/assessments',
  family = '/family/children/' + childId;
async function call(token, method, path, body, expected) {
  const r = await fetch('http://127.0.0.1:4414/api/v1' + path, {
    method,
    headers: {
      Origin: 'http://127.0.0.1:3414',
      'Content-Type': 'application/json',
      'X-CSRF-Protection': '1',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body && JSON.stringify(body),
  });
  const json = await r.json();
  console.log(method, path.replace(/[0-9a-f-]{36}/g, '…'), r.status, json.code);
  if (expected ? json.code !== expected : !r.ok) throw Error(JSON.stringify(json).slice(0, 400));
  return json.data;
}
async function run(mode) {
  const login = async (name) =>
    (
      await call(
        null,
        'POST',
        name ? '/auth/login' : '/auth/child/login',
        name
          ? { email: name + '@lumikids.local', password: process.env.UAT_PASSWORD }
          : { code: 'ANAB2342' },
      )
    ).accessToken;
  const t = await login('hieunguyen'),
    g = await login('viethieu'),
    k = await login();
  const get = () => call(k, 'GET', '/gameplay/assignments');
  const start = (assignmentId, expected) =>
    call(
      k,
      'POST',
      '/gameplay/sessions',
      { assignmentId, versionId, startRequestId: randomUUID() },
      expected,
    );
  const complete = async (id) => {
    const { sessionId } = await start(id);
    const events = [
      [3, 0],
      [9, 30],
    ].map(([hour, minute], i) => ({
      schemaVersion: 1,
      actionType: 'SET_CLOCK',
      sourceId: 'q' + (i + 1),
      hands: { hour, minute },
      adjustmentCount: 1,
      eventId: randomUUID(),
      attemptIndex: i + 1,
      timestamp: new Date().toISOString(),
      result: 'CORRECT',
    }));
    const data = await call(k, 'POST', '/gameplay/sessions/' + sessionId + '/events', { events });
    assert.equal(data.status, 'COMPLETED');
  };
  if (mode === 'timed') {
    const payload = {
      title: 'Thử thách giờ vàng',
      expectedChildIds: [childId],
      note: '',
      requestKey: randomUUID(),
      target: { type: 'CHILDREN', childIds: [childId] },
      maxPlays: 1,
      versionIds: [versionId],
      dueAt: new Date(Date.now() + 12000).toISOString(),
    };
    const a = await call(t, 'POST', tc + '/assignments', payload);
    require('fs').writeFileSync('combo.json', JSON.stringify({ assignmentId: a.assignmentId }));
    await complete(a.assignmentId);
  }
  if (mode === 'play') {
    for (const id of [open, home, limit]) {
      if (!(await get()).find((a) => a.assignmentId === id).games[0].completedPlays) await complete(id);
    }
    await start(limit, 'PLAY_LIMIT_REACHED');
    assert(!(await get()).some((a) => a.assignmentId === future));
    const list = await call(g, 'GET', family + '/activities?limit=50&state=UPCOMING');
    assert(list.some((a) => a.assignmentId === future && a.state === 'UPCOMING'));
  }
  if (mode === 'notes') {
    const d = (n) => new Date(Date.now() - 86400000 * n).toISOString().slice(0, 10);
    const existing = await call(t, 'GET', notes);
    let n =
      existing.find((r) => r.content.includes('hai kim')) ??
      (await call(t, 'POST', notes, {
        scope: 'CRITERION',
        criterionCode: '49',
        periodStart: d(9),
        periodEnd: d(0),
        content: 'An nhận biết hai kim của đồng hồ và biết chỉnh giờ đúng.',
      }));
    const path = notes + '/' + n.assessmentId;
    if (n.status === 'DRAFT') {
      assert(
        !(await call(g, 'GET', family + '/teacher-notes')).some((x) => x.assessmentId === n.assessmentId),
      );
      const ver = n.updatedAt;
      n = await call(t, 'POST', path + '/publish', { expectedUpdatedAt: ver });
      await call(
        t,
        'PATCH',
        path,
        { expectedUpdatedAt: ver, content: 'Phiên bản đã cũ', reason: 'Thử phiên bản cũ' },
        'CONFLICT',
      );
    }
    if (!n.editedAt)
      n = await call(t, 'PATCH', path, {
        expectedUpdatedAt: n.updatedAt,
        reason: 'Kiểm tra lịch sử nội bộ',
        content:
          'An nhận biết hai kim của đồng hồ và biết chỉnh giờ đúng. Gia đình có thể cùng con xem giờ ăn sáng mỗi ngày.',
      });
    const visible = (await call(g, 'GET', family + '/teacher-notes')).find(
      (x) => x.assessmentId === n.assessmentId,
    );
    assert(visible.lastEditorName && visible.editedAt && !visible.reason && !visible.revisions);
    const result = await call(t, 'POST', person + '/assessment-drafts', {
      mode: 'SUMMARY',
      ageGroup: '5-6',
    });
    console.log('DRAFTS', result.created.length, result.skipped.length);
    const grants = family + '/support-grants';
    if (!(await call(g, 'GET', grants)).some((x) => x.active))
      await call(g, 'POST', grants, { hours: 6 });
    const payload = {
      requestKey: randomUUID(),
      title: 'Cả nhà cùng xem giờ',
      versionIds: [versionId],
      dueAt: null,
    };
    const a = await call(g, 'POST', family + '/activities', payload);
    const b = await call(g, 'POST', family + '/activities', payload);
    assert.equal(a.assignmentId, b.assignmentId);
  }
}
module.exports = { call };
if (require.main === module)
  run(process.argv[2]).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
