const fs = require('fs'),
  { login } = require('./probe.cjs'),
  ids = require('./ids.json');
const role = process.argv[2],
  dir = 'evidence/',
  prefix = ['review', 'finish', 'result', 'old', 'new'].includes(role)
    ? 'teacher'
    : ['lock', 'unlock'].includes(role)
      ? 'admin'
      : role === 'play'
        ? 'child'
        : ['family', 'end'].includes(role)
          ? 'guardian'
          : role === 'decision'
            ? 'teacher'
            : role === 'after'
              ? 'child'
              : role;
const t = '/teacher/classrooms/' + ids.classId,
  student = t + '/children/' + ids.childId,
  assign = t + '/assignments/',
  family = '/family/children/' + ids.childId,
  admin = '/admin/classrooms/' + ids.classId;
require('./browser.cjs')(async (p, base) => {
  p.setDefaultTimeout(6500);
  const click = async (s) => p.getByText(s, { exact: true }).first().click();
  const button = async (s) => p.getByRole('button', { name: s, exact: true }).first().click();
  const wait = async (n = 620) => p.waitForTimeout(n);
  const go = async (path) => {
    await p.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await wait(720);
  };
  const shot = async (id, title, path, action, check) => {
    try {
      if (path) await go(path);
      if (action) await action();
      await wait(440);
      await p.evaluate(() => document.fonts.ready);
      const body = await p.locator('body').innerText();
      const file = prefix + '-' + id;
      const href = p.url().replace(base, '');
      if (path && href.split('?')[0] !== path.split('?')[0]) throw Error('redirect ' + href);
      if (
        body.length < 20 ||
        /Application error|This page could not be found|Internal server error|Not FoundThử lại/.test(body)
      )
        throw Error(body.slice(-130));
      if (check && !body.includes(check)) throw Error('missing ' + check + ' ' + body.slice(-130));
      await p.screenshot({
        path: dir + file + '.png',
        fullPage: true,
        animations: 'disabled',
        timeout: 16000,
      });
      fs.writeFileSync(
        dir + file + '.json',
        JSON.stringify({ title, href, file, role: prefix, text: body }),
      );
      console.log('OK', file, title);
    } catch (e) {
      console.log('FAIL', id, title, e.message.slice(0, 240));
    }
  };
  if (role === 'public') {
    await shot('01', 'Đăng nhập người lớn');
    await shot('02', 'Đăng nhập bằng mã của bé', null, () => click('Bé vào chơi'));
    await shot('03', 'Đăng ký phụ huynh', '/register');
    await shot('04', 'Quên mật khẩu', '/forgot-password');
    await shot('05', 'Trang giới thiệu', '/', () => wait(2500));
    return;
  }
  await login(p, prefix);
  const other = '/teacher/classrooms/' + ids.other;
  if (role === 'old') {
    await shot(
      '40',
      'Chi trước khi chuyển lớp',
      t + '/children/' + ids.kids[2],
      () => click('Nhận xét'),
      'Nháp riêng lớp',
    );
  }
  if (role === 'new') {
    await shot(
      '41',
      'Lớp mới chỉ thấy bản đã phát hành',
      other + '/children/' + ids.kids[2],
      () => click('Nhận xét'),
      'Chi nhận biết',
    );
    await shot('42', 'Tiến độ lớp cũ sau khi Chi chuyển đi', assign + ids.open);
    await shot('43', 'Danh sách lớp mới', other, null, 'Bảo Chi');
  }
  if (role === 'end') {
    await shot(
      '14',
      'Đã thu hồi quyền hỗ trợ',
      family,
      () => click('Thông tin & Lớp'),
      'Cho phép hỗ trợ',
    );
    await shot('15', 'Mở bài theo năng lực cho con', family, async () => {
      await click('Luyện theo năng lực');
      await wait();
      await click('Luyện trò này');
      await wait();
      await click('Mở cho con chơi (1)');
      await wait(800);
    });
    await shot('16', 'Kết quả cuối sau phiên chơi', family, null, 'Cập nhật gần nhất');
    await p.setViewportSize({ width: 390, height: 844 });
    await shot('17', 'Kho trò chơi gia đình trên điện thoại', family, () => click('Kho trò chơi'));
  }
  if (role === 'review') {
    await shot('04', 'Nhóm trong lớp', t, () => click('Nhóm'), 'Mầm Xanh');
    await shot('05', 'Lời mời đã sử dụng', t, () => click('Phụ huynh'));
    await shot('32', 'Yêu cầu vào lớp đang chờ', other, () => click('Phụ huynh'), 'Bảo Ngọc');
    await shot('33', 'Yêu cầu xin gia hạn', assign + ids.closed, null, 'Đồng ý');
    await shot('34', 'Gia hạn cho An', null, () => button('Đồng ý'), 'Đang mở');
    await shot(
      '35',
      'Lịch sử sửa nội bộ',
      student,
      async () => {
        await click('Nhận xét');
        await wait();
        await p
          .getByText(/Lịch sử sửa/)
          .first()
          .click();
      },
      'Kiểm tra lịch sử nội bộ',
    );
    await shot('36', 'Bằng chứng cho nháp', student, async () => {
      await click('Nhận xét');
      await wait();
      await p
        .getByText(/Xem bằng chứng/)
        .first()
        .click();
    });
    await shot(
      '28',
      'Đặt ba lượt mỗi trò',
      assign + 'new',
      async () => {
        await click('Tiếp tục chọn trò');
        await click('Xem giờ (v1)');
        await click('Kiểm tra bài');
        await p.locator('#title').fill('Mỗi ngày một giờ vui');
        await p.getByPlaceholder('Không giới hạn').fill('3');
        await p.locator('select').last().selectOption(ids.plan);
      },
      'Số lượt tối đa',
    );
    await shot(
      '29',
      'Giao bài thành công',
      null,
      async () => {
        await button('Giao bài');
        await wait(850);
      },
      'Giới hạn ban đầu',
    );
  }
  if (role === 'lock' || role === 'unlock') {
    await shot(
      role === 'lock' ? '21' : '22',
      role === 'lock' ? 'Bình bị khóa đăng nhập' : 'Đã mở khóa cho Bình',
      admin + '/children/' + ids.kids[1],
      () => click('Thông tin & Mã'),
      role === 'lock' ? 'Kiểm thử mã đăng nhập' : 'Không khóa',
    );
  }
  if (role === 'play') {
    await go('/child/games');
    await shot(
      '10',
      'Xin cả lượt và thời gian',
      null,
      async () => {
        await p.locator('summary').first().click();
        await button('Xin thêm lượt và thời gian');
      },
      'Đang chờ cô',
    );
    await shot(
      '11',
      'Đặt kim đồng hồ',
      '/child/games/' + ids.versionId + '?assignmentId=' + ids.home,
      async () => {
        await p.locator('.clock-confirm').waitFor();
        await wait(600);
        if (await p.getByText('Bắt đầu', { exact: true }).first().isVisible()) await click('Bắt đầu');
        await wait(700);
      },
    );
  }
  if (role === 'finish') {
    await shot('37', 'Duyệt trẻ vào lớp', other, null, 'Bảo Ngọc');
    await shot(
      '38',
      'Yêu cầu hai điều kiện',
      assign + require('./combo.json').assignmentId,
      null,
      'Đồng ý',
    );
  }
  if (role === 'result') {
    await shot(
      '39',
      'Đã gia hạn và cấp hai lượt',
      assign + require('./combo.json').assignmentId,
      null,
      'Còn 2 lượt',
    );
  }
  if (role === 'family') {
    await shot('10', 'Trẻ mới được nhận vào lớp', '/family', null, 'Bảo Ngọc');
    await shot('11', 'Thông báo của phụ huynh', null, () =>
      p
        .getByRole('button', { name: /thông báo/i })
        .first()
        .click(),
    );
    await shot('12', 'Hoạt động theo năng lực', family, async () => {
      await click('Luyện theo năng lực');
      await wait();
      await click('Luyện trò này');
    });
    await shot('13', 'Lịch sử chơi sau khi hoàn thành', family);
  }
  if (role === 'admin') {
    for (const [i, [title, path]] of [
      ['Tổng quan trường', ''],
      ['Danh sách trẻ', '/children'],
      ['Danh sách lớp', '/classrooms'],
      ['Chi tiết lớp', admin.slice(6)],
      ['Hồ sơ trẻ', admin.slice(6) + '/children/' + ids.childId],
      ['Xem bài giao', admin.slice(6) + '/assignments/' + ids.adaptive],
      ['Năm học', '/school-years'],
      ['Nhóm tuổi', '/age-groups'],
      ['Danh mục chuẩn', '/curriculum'],
      ['Tài khoản giáo viên', '/teachers'],
      ['Tài khoản phụ huynh', '/guardians'],
      ['Kho trò chơi', '/games'],
      ['Chi tiết trò chơi', '/games/' + ids.versionId],
      ['Tạo trò chơi', '/games/create'],
      ['Thư viện hình ảnh', '/game-assets'],
      ['Quyền hỗ trợ', '/support'],
      ['Xem hồ sơ được hỗ trợ', '/support/' + ids.childId],
      ['Sử dụng AI', '/token-usage'],
      ['Cài đặt trang', '/settings'],
      ['Hồ sơ đánh giá', '/children/' + ids.childId + '/assessment-profile'],
    ].entries())
      await shot(String(i + 1).padStart(2, '0'), title, '/admin' + path);
  }
  if (role === 'teacher') {
    await shot('01', 'Lớp phụ trách', null, null, 'Hướng Dương');
    await shot('02', 'Danh sách trẻ', t);
    for (const [i, tab] of ['Bài đã giao', 'Nhóm', 'Phụ huynh'].entries())
      await shot('0' + (i + 3), tab, null, () => click(tab));
    await shot('06', 'Bài có giới hạn và giáo án', assign + ids.open);
    await shot('07', 'Giao theo năng lực', assign + ids.adaptive);
    await shot('08', 'Bài chưa đến ngày mở', assign + ids.future);
    await shot('09', 'Bài đã hết hạn', assign + ids.closed);
    await shot('10', 'Hồ sơ phát triển', student);
    for (const [i, tab] of [
      'Xu hướng',
      'Chỉ số',
      'Lịch sử chơi',
      'Gợi ý & Độ khó',
      'Nhận xét',
      'Thông tin & Mã',
    ].entries())
      await shot(String(11 + i), tab, null, () => click(tab));
    for (const [i, [title, path]] of [
      ['Kho trò', '/teacher/games'],
      ['Trò xem giờ', '/teacher/games/' + ids.versionId],
      ['Tạo trò', '/teacher/games/create'],
      ['Giáo án', '/teacher/lesson-plans'],
      ['Giáo án đã hoàn thành', '/teacher/lesson-plans/' + ids.plan],
      ['Trình chiếu', '/teacher/lesson-plans/' + ids.plan + '/present'],
      ['Mức sử dụng AI', '/teacher/token-usage'],
      ['Thông tin cá nhân', '/account'],
      ['Bảo mật tài khoản', '/account/security'],
    ].entries())
      await shot(String(17 + i), title, path);
    await shot('26', 'Chọn người nhận và lịch', assign + 'new');
    await shot('27', 'Chọn trò cụ thể', null, () => click('Tiếp tục chọn trò'));
  }
  if (role === 'guardian') {
    await shot('01', 'Các con trong gia đình', null, null, 'Minh An');
    await shot('02', 'Kết quả, nhận xét và lịch sử', family, null, 'Cập nhật gần nhất');
    for (const [i, tab] of [
      'Kho trò chơi',
      'Tạo trò riêng',
      'Luyện theo năng lực',
      'Thông tin & Lớp',
    ].entries())
      await shot('0' + (i + 3), tab, null, () => click(tab));
    await shot('07', 'Vào lớp bằng mã mời', '/family/join');
    await shot(
      '08',
      'Mở bài hẹn giờ từ thông báo',
      family + '?assignment=' + ids.future,
      null,
      'Ngày mai mình cùng chơi',
    );
    await shot('09', 'Hồ sơ chưa đủ dữ liệu', '/family/children/' + ids.kids[1]);
  }
  if (role === 'child') {
    await shot('01', 'Bài của An', null, null, 'Chào An');
    await shot('02', 'Hết lượt chơi', null, () => click('Thử thách một lượt'), 'Xin thêm lượt');
    await shot('03', 'Gửi yêu cầu thêm lượt', null, () => button('Xin thêm lượt'), 'Đang chờ cô');
    await shot(
      '04',
      'Các bài hết hạn',
      null,
      () => p.locator('summary').first().click(),
      'Xin thêm thời gian',
    );
    await shot('05', 'Gửi yêu cầu gia hạn', null, () =>
      p.getByRole('button', { name: 'Xin thêm thời gian' }).first().click(),
    );
    await shot('06', 'Trang cá nhân của An', '/child/me');
    await shot('07', 'Hồ sơ đánh giá của bé', '/child/assessment-profile/' + ids.childId);
    await shot(
      '08',
      'Màn chơi xem giờ',
      '/child/games/' + ids.versionId + '?assignmentId=' + ids.open,
      () => wait(1200),
    );
  }
  if (role === 'decision') {
    await shot('30', 'Yêu cầu thêm lượt', assign + ids.limit, null, 'Đồng ý');
    await shot('31', 'Đã cấp thêm lượt', null, () => button('Đồng ý'), 'Còn 1 lượt');
  }
  if (role === 'after')
    await shot('09', 'An nhận thêm lượt', null, () => click('Thử thách một lượt'), 'Còn 1 lượt');
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
