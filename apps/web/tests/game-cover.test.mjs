import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ColorBoardCover } from "../src/features/game-library/color-board-cover.tsx";

test("a colour board cover draws the tray, every cell and ball of the saved board", () => {
  const html = renderToStaticMarkup(createElement(ColorBoardCover, { board: { gridSize: 5, balls: [{ color: "RED", cell: 0 }, { color: "RED", cell: 8 }] } }));
  assert.equal(html.match(/<rect/g).length, 26);
  assert.equal(html.match(/colors\/red\.webp/g).length, 2);
});
