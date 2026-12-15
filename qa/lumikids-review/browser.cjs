const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = 'http://127.0.0.1:3414';
module.exports = async (fn) => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
    args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 960 },
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
    });
    p.on('pageerror', (e) => console.log('PAGE ERROR', e.message.slice(0, 140)));
    p.on('response', (r) => {
      if (r.status() >= 400 && !r.url().includes('/refresh'))
        console.log('HTTP', r.status(), r.url().slice(0, 130));
    });
    await p.goto(base + '/login');
    await p.waitForTimeout(900);
    await fn(p, base, b);
  } finally {
    await b.close();
  }
};
