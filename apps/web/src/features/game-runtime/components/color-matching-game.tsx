"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { MATCHING_COLORS, areNeighbourCells } from "@lumikids/shared";
import type { MatchingColor, MatchingColorContent, MatchingState } from "@lumikids/shared";
import { ballsOf, crossedIds, isJoined, liftFinger, lineAnswer, moveTo, pairAt, pressCell } from "../model/color-lines";
import type { ColorLine } from "../model/color-lines";
import { PlayBoard } from "./play-board";
import type { RendererCommonProps } from "./types";

const LABELS = Object.fromEntries(MATCHING_COLORS.map((entry) => [entry.color, entry.label])) as Record<MatchingColor, string>;
const ARROWS: Record<string, readonly [down: number, across: number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};

/** A pointing hand in cell units; its fingertip is at 0,0. */
const HAND =
  "M0 -0.03 C0.06 -0.03 0.09 0.01 0.09 0.07 L0.09 0.27 C0.13 0.23 0.21 0.24 0.22 0.3 C0.27 0.26 0.34 0.28 0.35 0.34 C0.4 0.31 0.46 0.34 0.46 0.4 L0.46 0.55 C0.46 0.7 0.38 0.78 0.25 0.78 L0.15 0.78 C0.05 0.78 0 0.73 -0.05 0.65 L-0.2 0.44 C-0.25 0.36 -0.16 0.3 -0.1 0.36 L-0.09 0.37 L-0.09 0.07 C-0.09 0.01 -0.06 -0.03 0 -0.03 Z";

export const colorBallUrl = (color: MatchingColor) => `/child-clay/colors/${color.toLowerCase()}.webp`;

/** "Nối cùng màu": draw a line through the cells from a ball to the ball of its colour; lines never cross. */
export function ColorMatchingGame({
  content,
  state,
  onAction,
  hint,
}: RendererCommonProps & { content: MatchingColorContent; state: MatchingState }) {
  const size = content.gridSize;
  const grid = useRef<HTMLDivElement>(null);
  const finger = useRef<{ id: number; cell: number; moved: boolean } | null>(null);
  const [line, setLine] = useState<ColorLine | null>(null);
  // Several pointer events may arrive before React renders: they all work on the newest line.
  const newest = useRef<ColorLine | null>(null);
  const draw = (next: ColorLine | null) => {
    newest.current = next;
    setLine(next);
  };

  const balls = ballsOf(content);
  const colorOf = (cell: number) => balls.find((ball) => ball.cell === cell)!.color;
  const place = (cell: number) => `hàng ${Math.floor(cell / size) + 1}, cột ${(cell % size) + 1}`;

  function answer(path: ColorLine) {
    const ids = lineAnswer(content, path);
    finger.current = null;
    draw(null);
    if (ids) onAction({ actionType: "MATCH_DROP", ...ids, path: [...path] });
  }
  function show(next: ColorLine) {
    if (isJoined(content, next)) answer(next);
    else draw(next);
  }

  /** The cell under the finger; null on the border between cells, so a shaky finger draws no zigzag. */
  function cellUnder(event: PointerEvent, exact: boolean): number | null {
    const box = grid.current!.getBoundingClientRect();
    const at = (offset: number, length: number) => Math.min(size - 0.001, Math.max(0, (offset / length) * size));
    const across = at(event.clientX - box.left, box.width);
    const down = at(event.clientY - box.top, box.height);
    const offCentre = Math.max(Math.abs((across % 1) - 0.5), Math.abs((down % 1) - 0.5));
    return !exact && offCentre > 0.42 ? null : Math.floor(down) * size + Math.floor(across);
  }
  function press(event: PointerEvent<HTMLDivElement>) {
    if (state.completed || finger.current || event.button !== 0 || event.currentTarget.closest("fieldset")?.disabled) return;
    const cell = cellUnder(event, true)!;
    const next = pressCell(content, newest.current, cell);
    if (!next) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    finger.current = { id: event.pointerId, cell, moved: false };
    show(next);
  }
  function move(event: PointerEvent) {
    if (finger.current?.id !== event.pointerId || !newest.current) return;
    const cell = cellUnder(event, false);
    if (cell === null || cell === finger.current.cell) return;
    finger.current = { ...finger.current, cell, moved: true };
    show(moveTo(content, newest.current, cell));
  }
  function lift(event: PointerEvent, cancelled = false) {
    const held = finger.current;
    const drawn = newest.current;
    if (held?.id !== event.pointerId || !drawn) return;
    finger.current = null;
    // Lifted on a ball of another colour, right next to the end of the line: that is the child's answer.
    const other = pairAt(content, held.cell);
    if (!cancelled && held.moved && other && other !== pairAt(content, drawn[0]) && areNeighbourCells(drawn[drawn.length - 1], held.cell, size))
      answer([...drawn, held.cell]);
    else draw(liftFinger(content, state, drawn));
  }
  function key(event: KeyboardEvent, cell: number) {
    if (state.completed) return;
    const arrow = ARROWS[event.key];
    const current = newest.current;
    if (event.key === "Enter" || event.key === " ") draw([cell]);
    else if (event.key === "Escape" && current) draw(null);
    else if (arrow && current) {
      const tip = current[current.length - 1];
      const row = Math.floor(tip / size) + arrow[0];
      const column = (tip % size) + arrow[1];
      if (row >= 0 && row < size && column >= 0 && column < size) show(moveTo(content, current, row * size + column));
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  const last = state.lastInteraction;
  const wrong = last?.actionType === "MATCH_DROP" && last.result === "INCORRECT" ? last : null;
  const replaced = line ? crossedIds(content, state, line) : new Set<string>();
  const hinted = hint ? content.pairs.find((pair) => pair.sourceId === hint.taskId && !state.matches.some((done) => done.sourceId === pair.sourceId)) : undefined;
  // How to play, without words: the first steps (never the whole line) of the longest pair.
  const demo =
    state.attemptCount === 0 && !line && !hinted
      ? content.pairs.reduce((longest, pair) => (pair.path.length > longest.path.length ? pair : longest)).path.slice(0, 3)
      : null;
  const tint = new Map<number, MatchingColor>();
  for (const pair of state.matches) if (!replaced.has(pair.sourceId)) pair.path?.forEach((cell) => tint.set(cell, colorOf(pair.path![0])));
  line?.forEach((cell) => tint.set(cell, colorOf(line[0])));

  const points = (cells: ColorLine) => cells.map((cell) => `${(cell % size) + 0.5},${Math.floor(cell / size) + 0.5}`).join(" ");
  const rope = (cells: ColorLine, id: string, className: string) => (
    <g key={id} className={className} data-color={colorOf(cells[0])}>
      <polyline className="color-rope" points={points(cells)} />
      <polyline className="color-rope-shine" points={points(cells)} />
    </g>
  );

  return (
    <PlayBoard variant="matching" title="Nối hai màu giống nhau!">
      <div className="color-board" data-grid-size={size}>
        <div
          ref={grid}
          role="group"
          aria-label="Bàn nối màu. Chọn một viên màu rồi dùng phím mũi tên để vẽ dây."
          className="color-grid"
          onPointerDown={press}
          onPointerMove={move}
          onPointerUp={(event) => lift(event)}
          onPointerCancel={(event) => lift(event, true)}
        >
          {Array.from({ length: size * size }, (_, cell) => (
            <span key={cell} aria-hidden="true" className="color-cell" data-color={tint.get(cell)} style={{ gridArea: `${Math.floor(cell / size) + 1} / ${(cell % size) + 1}` }} />
          ))}
          <svg className="color-lines" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
            {demo && <polyline className="color-demo-rope" pathLength={1} data-color={colorOf(demo[0])} points={points(demo)} />}
            {hinted && <polyline className="color-hint" data-color={colorOf(hinted.path[0])} points={points(hinted.path)} />}
            {state.matches.map((pair) => pair.path && rope(pair.path, pair.sourceId, replaced.has(pair.sourceId) ? "is-replaced" : ""))}
            {line && rope(line, "drawing", "")}
            {line && line.length > 1 && (
              <circle className="color-tip" data-color={colorOf(line[0])} cx={(line[line.length - 1] % size) + 0.5} cy={Math.floor(line[line.length - 1] / size) + 0.5} r={0.24} />
            )}
          </svg>
          {balls.map((ball) => {
            const pair = pairAt(content, ball.cell)!;
            const done = state.matches.some((match) => match.sourceId === pair.sourceId);
            const held = line !== null && pairAt(content, line[0]) === pair;
            const shaking = wrong?.path && (wrong.path[0] === ball.cell || wrong.path[wrong.path.length - 1] === ball.cell);
            return (
              <button
                key={ball.id}
                type="button"
                aria-label={`Màu ${LABELS[ball.color]}, ${place(ball.cell)}${done ? ", đã nối" : ""}`}
                className={`color-ball ${held ? "is-held" : ""} ${done ? "is-joined" : ""} ${hinted === pair ? "is-hinted" : ""}`}
                style={{ gridArea: `${Math.floor(ball.cell / size) + 1} / ${(ball.cell % size) + 1}` }}
                onKeyDown={(event) => key(event, ball.cell)}
                onDragStart={(event) => event.preventDefault()}
              >
                {/* A new key restarts the shake for every wrong try. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img key={shaking ? wrong.eventId : "still"} src={colorBallUrl(ball.color)} alt="" draggable={false} className={shaking ? "is-wrong" : undefined} />
              </button>
            );
          })}
          {demo && (
            <svg className="color-lines color-demo" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
              <path className="color-demo-hand" style={{ offsetPath: `path("M${points(demo).replaceAll(" ", " L")}")` }} d={HAND} />
            </svg>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {line ? `Dây màu ${LABELS[colorOf(line[0])]} đang ở ${place(line[line.length - 1])}` : ""}
        </p>
      </div>
    </PlayBoard>
  );
}
