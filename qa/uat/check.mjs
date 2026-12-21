import { chromium, firefox } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

for (const engine of [chromium, firefox]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
      offline: true,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    await page.goto(new URL("./index.html", import.meta.url).href);
    const el = (name) => page.locator("#" + name);
    const submit = () => page.locator("button[type=submit]").click();
    const download = async (name) => {
      const [d] = await Promise.all([
        page.waitForEvent("download"),
        el(name).click(),
      ]);
      return readFile(await d.path(), "utf8");
    };
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    assert.equal(await el("change").isVisible(), false);
    async function enter(round) {
      await el("num").fill("01");
      await el("round").selectOption(round);
      await el("sha").fill(round === "1" ? "aaaaaaa" : "bbbbbbb");
      await el("agree").check();
      if (round === "2") await el("change").fill("Thay đổi mẫu");
      await el("note").fill("=1+1");
      await el("timer0").click();
      await el("timer0").click();
      assert.ok(Number(await el("seconds0").inputValue()) > 0);
      for (let i = 0; i < 3; i++) {
        await el("result" + i).selectOption(
          i === 1 && round === "1" ? "help" : "pass",
        );
        await el("seconds" + i).fill(i === 2 && round === "1" ? "301" : "300");
        await el("errors" + i).fill("0");
      }
      for (let i = 0; i < 10; i++)
        await el("q" + i).selectOption(round === "1" ? "3" : i % 2 ? "1" : "5");
      await submit();
    }
    await enter("1");
    assert.match(await el("stats").textContent(), /1\/3.*50.00/);
    await enter("1");
    assert.match(await el("message").textContent(), /đã có/);
    await el("fresh").click();
    await enter("2");
    assert.match(
      await el("pair").textContent(),
      /1 cặp.*33.33% → 100.00%.*50.00 → 100.00/,
    );
    await page.reload();
    assert.equal(await el("records").locator("button").count(), 2);
    const json = await download("backup");
    const rows = JSON.parse(json);
    assert.equal(rows.length, 2);
    assert.match(await download("csv"), /"'=1\+1"/);
    assert.match(await download("md"), /Thay đổi mẫu/);
    await el("records").locator("button").first().click();
    await el("remove").click();
    assert.equal(await el("records").locator("button").count(), 1);
    const restore = (content) =>
      el("file").setInputFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(content),
      });
    await restore(json);
    await page.waitForFunction(
      () => document.querySelectorAll("#records button").length === 2,
    );
    rows[0].answers[1] = 0;
    await restore(JSON.stringify(rows));
    await page.waitForFunction(() =>
      document.querySelector("#notice").textContent.includes("thiếu"),
    );
    assert.equal(await el("records").locator("button").count(), 2);
    await el("role").selectOption("PH");
    assert.match(await el("tasks").textContent(), /PH1/);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "offline UAT passed");
  } finally {
    await browser.close();
  }
}
