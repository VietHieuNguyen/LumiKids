import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ColorBoardCover } from "../src/features/game-library/color-board-cover.tsx";
import { OtherAgeGames } from "../src/features/classrooms/other-age-games.tsx";

test("a colour board cover draws the tray, every cell and ball of the saved board", () => {
  const html = renderToStaticMarkup(createElement(ColorBoardCover, { board: { gridSize: 5, balls: [{ color: "RED", cell: 0 }, { color: "RED", cell: 8 }] } }));
  assert.equal(html.match(/<rect/g).length, 26);
  assert.equal(html.match(/colors\/red\.webp/g).length, 2);
});

const game = (name, ageGroup) => ({ versionId: name, name, ageGroup });
const older = { ageGroupId: "AGE_5_6", name: "Lá (5–6 tuổi)", minAge: 5, maxAge: 6 };
const younger = { ageGroupId: "AGE_4_5", name: "Chồi (4–5 tuổi)", minAge: 4, maxAge: 5 };
const render = (items) => renderToStaticMarkup(createElement(OtherAgeGames, { items, ageGroup: older, open: true }));

test("the assignment page names the games it cannot give and says which age they are for", () => {
  const html = render([game("Ghép đôi (v9)", younger), game("Ghép đôi (v7)", older), game("Xem giờ (v1)", null)]);
  assert.match(html, /Trò của nhóm tuổi khác \(2\)/);
  assert.match(html, /Ghép đôi \(v9\)/);
  assert.match(html, /Chồi \(4–5 tuổi\)/);
  assert.match(html, /Chưa gắn nhóm tuổi/);
  assert.match(html, /5–6 tuổi/);
  assert.doesNotMatch(html, /Ghép đôi \(v7\)/);
  assert.equal(render([game("Ghép đôi (v7)", older)]), "");
});
