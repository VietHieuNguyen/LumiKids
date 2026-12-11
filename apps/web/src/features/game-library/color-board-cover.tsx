import type { MatchingColorCover } from "@lumikids/shared";
import { colorBallUrl } from "../game-runtime/components/color-matching-game";

/** Cover of a "Nối cùng màu" game: the board as the child first sees it, without any line. */
export function ColorBoardCover({ board, className = "h-full" }: { board: MatchingColorCover; className?: string }) {
  const size = board.gridSize;
  const at = (cell: number) => ({ x: cell % size, y: Math.floor(cell / size) });
  return (
    <svg viewBox={`-0.15 -0.15 ${size + 0.3} ${size + 0.3}`} className={`aspect-square ${className}`} aria-hidden="true">
      <rect x={-0.15} y={-0.15} width={size + 0.3} height={size + 0.3} rx={0.4} fill="#fff3e2" />
      {Array.from({ length: size * size }, (_, cell) => (
        <rect key={cell} x={at(cell).x + 0.03} y={at(cell).y + 0.03} width={0.94} height={0.94} rx={0.22} fill="#f6e3c9" />
      ))}
      {board.balls.map(({ color, cell }) => (
        <image key={cell} href={colorBallUrl(color)} x={at(cell).x + 0.11} y={at(cell).y + 0.11} width={0.78} height={0.78} />
      ))}
    </svg>
  );
}
