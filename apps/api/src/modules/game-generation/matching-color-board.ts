import { areNeighbourCells } from '@lumikids/shared';

const MIN_LINE = 3;

const pick = (count: number, random: () => number) =>
  Math.min(count - 1, Math.floor(random() * count));

function neighbours(cell: number, size: number): number[] {
  return [cell - size, cell - 1, cell + 1, cell + size].filter(
    (next) =>
      next >= 0 && next < size * size && areNeighbourCells(cell, next, size),
  );
}

/** One line through every cell: a snake, reshaped by random "backbite" moves at its ends. */
function fullLine(size: number, random: () => number): number[] {
  let line = Array.from({ length: size * size }, (_, index) => {
    const row = Math.floor(index / size);
    const column = index % size;
    return row * size + (row % 2 ? size - 1 - column : column);
  });
  for (let step = 0; step < size * size * 10; step++) {
    if (random() < 0.5) line.reverse();
    const end = line[line.length - 1];
    const options = neighbours(end, size).filter(
      (cell) => cell !== line[line.length - 2],
    );
    const at = line.indexOf(options[pick(options.length, random)]);
    line = [...line.slice(0, at + 1), ...line.slice(at + 1).reverse()];
  }
  return line;
}

/**
 * Lines that do not cross on a size x size board, so joining their ends is always possible.
 * `freeCells` cells are used by no line: the more there are, the easier the board.
 */
function drawLines(
  size: number,
  count: number,
  freeCells: number,
  random: () => number,
): number[][] {
  const lengths = Array.from({ length: count }, () => MIN_LINE);
  for (let rest = size * size - count * MIN_LINE; rest > 0; rest--)
    lengths[pick(count, random)]++;
  const line = fullLine(size, random);
  let start = 0;
  const lines = lengths.map((length) =>
    line.slice(start, (start += length)),
  );
  for (let free = 0; free < freeCells; free++) {
    const long = lines.filter((cells) => cells.length > MIN_LINE);
    const cells = long[pick(long.length, random)];
    if (random() < 0.5) cells.pop();
    else cells.shift();
  }
  return lines;
}

/** Shortest line between two balls over free cells, or null when they are walled in. */
function shortest(
  from: number,
  to: number,
  size: number,
  blocked: ReadonlySet<number>,
): number[] | null {
  const previous = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (const cell of queue) {
    if (cell === to) {
      const path = [to];
      while (path[0] !== from) path.unshift(previous.get(path[0])!);
      return path;
    }
    for (const next of neighbours(cell, size))
      if (!previous.has(next) && (next === to || !blocked.has(next))) {
        previous.set(next, cell);
        queue.push(next);
      }
  }
  return null;
}

/**
 * How often a child who simply draws the shortest line for each colour, in any order, gets all of
 * them joined: 1 = no planning needed, 0 = always has to go around or draw a line again.
 */
export function easeOf(
  lines: readonly (readonly number[])[],
  size: number,
  random: () => number,
  tries = 100,
): number {
  let solved = 0;
  for (let attempt = 0; attempt < tries; attempt++) {
    const blocked = new Set(lines.flatMap((l) => [l[0], l[l.length - 1]]));
    const order = [...lines]
      .map((l) => ({ l, key: random() }))
      .sort((a, b) => a.key - b.key);
    if (
      order.every(({ l }) => {
        const path = shortest(l[0], l[l.length - 1], size, blocked);
        path?.forEach((cell) => blocked.add(cell));
        return path;
      })
    )
      solved++;
  }
  return solved / tries;
}

export interface BoardRule {
  size: number;
  count: number;
  freeCells: number;
  /** Accepted range of easeOf. */
  ease: readonly [number, number];
}

/** Draws boards until one is as hard as asked; after many tries, keeps the closest one. */
export function drawBoard(rule: BoardRule, random: () => number): number[][] {
  const [low, high] = rule.ease;
  let best: { lines: number[][]; miss: number } | null = null;
  for (let attempt = 0; attempt < 3000; attempt++) {
    const lines = drawLines(rule.size, rule.count, rule.freeCells, random);
    // Two balls side by side would be joined without drawing anything.
    if (lines.some((l) => areNeighbourCells(l[0], l[l.length - 1], rule.size)))
      continue;
    const missOf = (ease: number) => Math.max(low - ease, ease - high, 0);
    let miss = missOf(easeOf(lines, rule.size, random));
    // Measured again before accepting: easy boards are so common that some look harder by chance.
    if (miss === 0) miss = missOf(easeOf(lines, rule.size, random, 400));
    if (!best || miss < best.miss) best = { lines, miss };
    if (miss === 0) break;
  }
  if (!best) throw new Error('No colour board could be drawn.');
  return best.lines;
}
