const { call } = require('./actions.cjs'),
  ids = require('./ids.json'),
  assert = require('node:assert/strict');
async function run(mode) {
  const auth = async (name) =>
    (
      await call(null, 'POST', '/auth/login', {
        email: name + '@lumikids.local',
        password: name === 'admin' ? process.env.UAT_ADMIN_PASSWORD : process.env.UAT_PASSWORD,
      })
    ).accessToken;
  const t = await auth('hieunguyen'),
    g = await auth('viethieu'),
    a = await auth('admin');
  const room = '/teacher/classrooms/' + ids.classId,
    moved = ids.kids[2],
    path = '/children/' + moved + '/assessments';
  const list = await call(t, 'GET', room + '/assignments?limit=2');
  const next = await call(t, 'GET', room + '/assignments?limit=2&after=' + list[1].assignmentId);
  assert.equal(new Set([...list, ...next].map((x) => x.assignmentId)).size, 4);
  await call(
    a,
    'PATCH',
    '/admin/classrooms/' + ids.classId,
    { status: 'ARCHIVED' },
    'CLASSROOM_NOT_EMPTY',
  );
  if (mode === 'before') {
    const d = { scope: 'OVERALL', periodStart: '2026-12-01', periodEnd: '2026-12-09' };
    const r = await call(t, 'POST', room + path, {
      ...d,
      content: 'Chi nhận biết kim giờ, kim phút và luyện tập cùng các bạn.',
    });
    await call(t, 'POST', room + path + '/' + r.assessmentId + '/publish', {
      expectedUpdatedAt: r.updatedAt,
    });
    await call(t, 'POST', room + path, {
      ...d,
      content: 'Nháp riêng lớp Hướng Dương, giáo viên tiếp tục quan sát.',
    });
  }
  if (mode === 'after') {
    await call(a, 'POST', '/admin/children/' + moved + '/transfer', { classId: ids.other });
    const ns = await call(t, 'GET', '/teacher/classrooms/' + ids.other + path);
    assert.equal(ns.length, 1);
    assert.equal(ns[0].status, 'PUBLISHED');
    assert(
      !(await call(t, 'GET', room + '/assignments/' + ids.open)).recipients.some(
        (x) => x.childId === moved,
      ),
    );
    const grants = '/family/children/' + ids.childId + '/support-grants';
    for (const grant of await call(g, 'GET', grants))
      if (grant.active) await call(g, 'POST', grants + '/' + grant.grantId + '/revoke', {});
    assert(!(await call(g, 'GET', grants)).some((x) => x.active));
  }
}
run(process.argv[2]).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
