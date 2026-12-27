"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ageGroupAccepts, type FamilyChild, type SavedGame } from "@lumikids/shared";
import { childLogin, refreshChildSession } from "@/lib/child-auth-api";
import { classroomError } from "../classrooms/api";
import { ErrorBanner } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import type { FamilyApi } from "./api";
import { familyAge } from "./family-age";
import { firstPicks } from "./first-picks";
import { guardianCatalogParams } from "./guardian-catalog-pagination";
import { DIFFICULTY_STYLES } from "./guardian-game-catalog";
import { playItemStats } from "./guardian-play-log";

// Category illustrations are bundled, including when the object store is offline.
const art: Record<SavedGame["gameType"], string[]> = {
  CLOCK_TIME: ["clock"],
  COUNTING: ["apple", "apple", "apple"],
  MATCHING: ["cat", "cat-shadow"],
  SHAPE_RECOGNITION: ["shape-circle", "shape-triangle", "shape-cube"],
  QUANTITY: ["basket-blue", "ball-blue"],
  CLASSIFICATION: ["basket-red", "basket-blue"],
  PATTERN: ["ball-red", "ball-blue", "ball-red"],
  SPATIAL_POSITION: ["measure-tree", "measure-truck"],
  TIME_SEQUENCE: ["clock", "measure-tree"],
  NON_STANDARD_MEASUREMENT: ["measure-cup", "measure-pitcher"],
  QUANTITY_COMPARISON_CHANGE: ["apple", "basket-red"],
};

export function FirstPlay({
  child,
  family,
  library,
}: {
  child: FamilyChild;
  family: FamilyApi;
  library: GameLibraryApi;
}) {
  const router = useRouter();
  const result = useSearchParams().get("result");
  const { childId, fullName } = child;
  const profile = `/family/children/${childId}`;
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [issuedHere, setIssuedHere] = useState(false);
  const [pending, setPending] = useState<SavedGame | null>(null);
  const months = familyAge(child.dob).months;
  const picks = useResource(async (signal) => {
    const group = (await library.ageGroups(signal)).find((item) => ageGroupAccepts(item, months));
    if (!group) return { ageGroupId: "", items: [] };
    const { ageGroupId } = group;
    const page = await library.list(
      guardianCatalogParams({ ageGroupId, page: 1, pageSize: 48, scope: "LIBRARY" }),
      signal,
    );
    return { ageGroupId, items: page.items };
  }, `picks:${months}`);
  const history = useResource(
    (signal) => family.playHistory(childId, 1, signal, "LIBRARY"),
    `${childId}:${result}`,
  );
  const done = history.data?.items.filter((item) => item.status === "COMPLETED") ?? [];
  const last = done.find((item) => item.sessionId === result);
  const stats = last?.evaluation ? playItemStats(last) : null;
  const games = firstPicks(
    picks.data?.items ?? [],
    picks.data?.ageGroupId ?? "",
    new Set(done.map((item) => item.versionId)),
  ).sort((a, b) => Number(a.gameType === last?.gameType) - Number(b.gameType === last?.gameType));
  const firstCode = !issuedHere && !child.loginCodeIssuedAt && !child.currentClass;

  async function open(game: SavedGame, code?: string) {
    if (busy) return;
    setBusy(game.versionId);
    setError("");
    try {
      if (firstCode) {
        const issued = await family.firstLoginCode(childId);
        setIssuedHere(true);
        await childLogin(issued.code);
      } else {
        const session = code ? await childLogin(code) : await refreshChildSession().catch(() => null);
        if (session?.child.childId !== childId) {
          setPending(game);
          if (code) setError("Mã này không thuộc hồ sơ đang chọn.");
          setBusy("");
          return;
        }
      }
      setPending(null);
      const activities = await family.activities(childId);
      const existing = activities.find(
        (a) => a.state === "OPEN" && a.games.some((g) => g.available && g.versionId === game.versionId),
      );
      const assignment =
        existing ??
        (await family.createActivity(childId, { title: game.name, versionIds: [game.versionId], dueAt: null }));
      router.push(`/child/games/${game.versionId}?assignmentId=${assignment.assignmentId}&first=1`);
    } catch (failure) {
      setError(classroomError(failure));
      setBusy("");
    }
  }

  return (
    <main className="classroom-workspace mx-auto max-w-5xl px-5 py-8 sm:py-14">
      {result && (
        <section className="mb-8 rounded-3xl bg-leaf-soft p-6">
          <h2 className="font-display text-2xl font-bold">
            {last ? `Con đã hoàn thành · ${last.gameName}` : "Kết quả của con"}
          </h2>
          <p className="my-3" role="status">
            {stats
              ? `Con làm đúng ${stats.correctCount}/${stats.totalTasks} câu, trong đó ${stats.firstTryCount} câu đúng ngay lần đầu.`
              : history.loading
                ? "Đang lấy kết quả…"
                : "Xem chi tiết lượt chơi trong hồ sơ của con."}
          </p>
          <Link href={profile} className="font-semibold text-leaf lumi-text-action">
            Xem toàn bộ kết quả
          </Link>
        </section>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="break-words min-w-0 font-semibold text-leaf">
          {fullName} · {Math.floor(months / 12)} tuổi
        </p>
        <Link className="font-semibold lumi-text-action" href={profile}>
          {result ? "Nghỉ tại đây" : "Bỏ qua"}
        </Link>
      </div>
      <h1 className="font-display text-3xl font-bold sm:text-4xl">
        {result ? "Lần tới con thử gì?" : "Cùng con chọn một trò chơi"}
      </h1>
      <p className="mt-3 text-ink-soft">
        {firstCode
          ? "Khi chọn chơi, LumiKids sẽ cấp mã đầu tiên và đăng nhập cho con trên máy này."
          : "Gợi ý theo độ tuổi, ưu tiên những trò con chưa chơi gần đây."}
      </p>
      {pending && (
        <form
          className="my-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void open(pending, String(new FormData(e.currentTarget).get("code")).trim());
          }}
        >
          <label className="font-semibold">
            Mã đăng nhập của {fullName}
            <input
              className="asset-input mt-1"
              name="code"
              required
              autoComplete="off"
              maxLength={12}
              placeholder="XXXX-XXXX"
            />
          </label>
          <button disabled={!!busy} className="lumi-button-sun">
            Vào chơi
          </button>
          <button
            type="button"
            disabled={!!busy}
            onClick={() => {
              setPending(null);
              setError("");
            }}
          >
            Hủy
          </button>
          <Link className="lumi-text-action" href={profile + "?tab=info"}>
            Quên mã?
          </Link>
        </form>
      )}
      {error && (
        <div role="alert" className="mt-4 text-red-800">
          {error}{" "}
          <Link className="lumi-text-action" href={profile + "?tab=info"}>
            Kiểm tra mã của con
          </Link>
        </div>
      )}
      {history.error || picks.error ? (
        <ErrorBanner
          message={history.error || picks.error}
          onRetry={() => {
            history.reload();
            picks.reload();
          }}
        />
      ) : history.loading || picks.loading ? (
        <p role="status">Đang tìm trò chơi…</p>
      ) : !games.length ? (
        <p className="my-6">Chưa có gợi ý mới. Bạn có thể chọn trò trong kho cùng con.</p>
      ) : (
        <ul className="my-6 grid gap-4 sm:grid-cols-3">
          {games.map((game, i) => (
            <li
              key={game.versionId}
              className="flex flex-col rounded-3xl border border-line bg-white p-4 shadow-sm"
            >
              <div
                className="flex h-24 items-center justify-center gap-1 overflow-hidden rounded-2xl sm:h-40"
                style={{ backgroundColor: ["#fff1cb", "#ddf2e9", "#e6efff"][i] }}
              >
                {art[game.gameType].map((name, index) => (
                  <Image
                    key={index}
                    alt=""
                    src={`/game-demo/${name}.svg`}
                    width={100}
                    height={100}
                    className="h-auto max-h-[80%] object-contain drop-shadow-sm"
                    style={{ width: Math.min(48, 78 / art[game.gameType].length) + "%" }}
                  />
                ))}
              </div>
              <h2 className="mt-4 font-display text-xl font-bold">{game.activityName}</h2>
              <p className="mb-4 mt-1 text-sm text-ink-soft">
                {game.ageGroup?.name} · {DIFFICULTY_STYLES[game.difficulty].label} · Bản {game.versionNumber}
              </p>
              <button
                className="lumi-button-sun mt-auto w-full"
                disabled={!!busy || !!pending}
                onClick={() => void open(game)}
                aria-label={`Chơi ngay · ${game.name}`}
              >
                {busy === game.versionId ? "Đang mở…" : "Chơi ngay →"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Link className="font-semibold text-leaf no-underline" href={profile + "?tab=catalog"}>
        Mở kho trò chơi
      </Link>
    </main>
  );
}
