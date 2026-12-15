const { call } = require('./actions.cjs'),
  ids = require('./ids.json'),
  fs = require('fs'),
  assert = require('assert/strict');
async function run(mode) {
  const login = async (name) =>
    (
      await call(null, 'POST', '/auth/login', {
        email: name + '@lumikids.local',
        password: name === 'admin' ? process.env.UAT_ADMIN_PASSWORD : process.env.UAT_PASSWORD,
      })
    ).accessToken;
  const t = await login('hieunguyen'),
    g = await login('viethieu'),
    a = await login('admin');
  const tc = '/teacher/classrooms/' + ids.classId,
    other = '/teacher/classrooms/' + ids.other;
  if (mode === 'prepare') {
    if (!(await call(t, 'GET', tc + '/groups')).length)
      await call(t, 'POST', tc + '/groups', { name: 'Nhóm Mầm Xanh', childIds: ids.kids.slice(0, 3) });
    const kids = await call(g, 'GET', '/family/children');
    const child =
      kids.find((c) => c.fullName === 'Nguyễn Bảo Ngọc') ??
      (await call(g, 'POST', '/family/children', {
        fullName: 'Nguyễn Bảo Ngọc',
        dob: '2021-02-11',
        gender: 'FEMALE',
      }));
    const { code } = await call(t, 'POST', other + '/invites', { expiresInDays: 3, maxUses: 1 });
    await call(g, 'POST', '/family/invites/preview', { code });
    const req = await call(g, 'POST', '/family/join-requests', {
      code,
      childId: child.childId,
      consentVersion: 'consent-v2',
      consentAccepted: true,
    });
    fs.writeFileSync('join.json', JSON.stringify({ childId: child.childId, requestId: req.requestId }));
  }
  if (mode === 'approve') {
    const r = require('./join.json');
    await call(
      t,
      'POST',
      other +
        '/join-requests/' +
        (await call(t, 'GET', other + '/join-requests?page=1')).items.find((x) => x.childId === r.childId)
          .requestId +
        '/decision',
      { approve: true },
    );
  }
  if (mode === 'lock' || mode === 'unlock') {
    const id = ids.kids[1];
    const s = await call(a, 'POST', '/admin/children/' + id + '/login-' + mode, {
      reason: 'Kiểm thử mã đăng nhập trong lớp mẫu',
    });
    const state = await call(a, 'GET', '/admin/children/' + id + '/login-lock');
    assert.equal(state.loginLocked, mode === 'lock');
    const res = await fetch('http://127.0.0.1:4414/api/v1/auth/child/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-csrf-protection': '1',
        origin: 'http://127.0.0.1:3414',
      },
      body: JSON.stringify({ code: 'ANAB2343' }),
    });
    assert.equal((await res.json()).code, mode === 'lock' ? 'CHILD_LOGIN_LOCKED' : 'OK');
  }
  if (mode === 'combined') {
    const row = await call(t, 'GET', tc + '/assignments/' + require('./combo.json').assignmentId);
    const req = row.recipients.find((r) => r.childId === ids.childId).pendingReplay;
    assert(req.versionId === ids.versionId);
    const path =
      tc +
      '/assignments/' +
      require('./combo.json').assignmentId +
      '/replay-requests/' +
      req.requestId +
      '/decision';
    await call(t, 'POST', path, { approve: true, extraPlays: 2 }, 'ASSIGNMENT_PERIOD_INVALID');
    await call(t, 'POST', path, {
      approve: true,
      extraPlays: 2,
      until: new Date(Date.now() + 72 * 3600000).toISOString(),
    });
  }
}
run(process.argv[2]).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
