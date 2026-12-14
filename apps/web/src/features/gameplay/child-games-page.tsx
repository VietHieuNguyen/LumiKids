"use client";
import Link from "next/link";
import { requestsOf, watchReplays } from "./replay-watch";
import { useEffect, useRef, useState } from "react";
import type { ChildAssignment, ChildAssignmentGame } from "@lumikids/shared";
import { GameSymbol } from "../game-runtime/components/game-symbol";
import { gameTypeLabels } from "../game-library/library-page";
import type { GameplayApi } from "./api";
import { GameplayApiError, gameplayError } from "./api";
import { ChildFrame, SayButton, Star } from "./child-frame";
import { deadlineLabel, givenName, progressSentence } from "./child-format";
import { useGameplaySession } from "./use-gameplay-session";
import { useSpeech } from "./use-speech";

export function ChildGamesPage() {
  const { session, loading, api, canPlay, logout } = useGameplaySession();
  if (loading || !session || !api)
    return (
      <ChildFrame>
        <main className="ck-main" role="status" aria-label="Đang mở">
          <div className="ck-skeleton" />
        </main>
      </ChildFrame>
    );
  if (!canPlay)
    return (
      <ChildFrame childName={session.child.fullName} logout={logout}>
        <main className="ck-main"><p className="ck-error">Tài khoản này chưa được phép chơi.</p></main>
      </ChildFrame>
    );
  return (
    <ChildFrame childName={givenName(session.child.fullName)} logout={logout}>
      <ChildHome key={session.child.childId} api={api} name={givenName(session.child.fullName)} />
    </ChildFrame>
  );
}

function sortIncompleteFirst(list: ChildAssignment[]): ChildAssignment[] {
  return [...list].sort((a, b) => {
    const aDone = a.games.length > 0 && a.games.every((game) => game.completed);
    const bDone = b.games.length > 0 && b.games.every((game) => game.completed);
    return Number(aDone) - Number(bDone);
  });
}

function ChildHome({ api, name }: { api: GameplayApi; name: string }) {
  const { canSpeak, speak } = useSpeech();
  const [items, setItems] = useState<ChildAssignment[] | null>(null);
  const [error, setError] = useState("");
  const closed=items?.filter(a=>a.source==="TEACHER"&&a.state==="CLOSED")??[];
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const watcher = useRef<ReturnType<typeof watchReplays> | null>(null);
  const [failed, setFailed] = useState<Record<string, string>>({});
  const hasPending = items?.some(item => requestsOf(item).some(r => r.status === "PENDING"));
  useEffect(() => {
    if (!items || !hasPending || sending) return;
    const subscription = watchReplays(api, items, setItems, setNotice);
    watcher.current = subscription;
    return () => {
      subscription.stop();
      watcher.current = null;
    };
  }, [api, items, hasPending, sending]);

  async function ask(assignmentId: string, versionId?: string) {
    watcher.current?.stop();
    setSending(true);
    setNotice("");
    setError("");
    const key = assignmentId + "/" + (versionId ?? "time");
    const requestKey = failed[key] ?? crypto.randomUUID();
    function clearFailure() {
      setFailed(previous => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
    try {
      const replayRequest = await api.requestReplay(assignmentId, versionId, requestKey);
      if (replayRequest.status !== "PENDING") {
        // Keep the same request key until the updated balance is visible.
        setItems(await api.assignments());
      } else {
        setItems(prev => prev?.map(item => {
          if (item.assignmentId !== assignmentId) return item;
          const others = requestsOf(item).filter(r => (r.versionId ?? null) !== (versionId ?? null));
          return { ...item, replayRequest, replayRequests: [replayRequest, ...others] };
        }) ?? null);
      }
      clearFailure();
    } catch (failure) {
      if (failure instanceof GameplayApiError && (failure.code === "REPLAY_NOT_NEEDED" || failure.status === 404)) {
        clearFailure();
        setRetry(n => n + 1);
      } else {
        setFailed(previous => ({ ...previous, [key]: requestKey }));
      }
    } finally {
      setSending(false);
    }
  }
  function replay(item: ChildAssignment, versionId?: string) {
    if (item.source !== "TEACHER") return null;
    const request = requestsOf(item).find(r => (r.versionId ?? null) === (versionId ?? null));
    const retryKey = failed[item.assignmentId + "/" + (versionId ?? "time")];
    if (request?.status === "PENDING")
      return <span className="ck-sent" role="status">Đang chờ cô trả lời</span>;
    const label = !versionId ? "Xin thêm thời gian"
      : item.state === "CLOSED" ? "Xin thêm lượt và thời gian" : "Xin thêm lượt";
    return (
      <div className="ck-replay">
        {retryKey ? <span role="alert">Chưa gửi được. Con thử lại nhé!</span>
          : request?.status === "REJECTED" && <span>Cô chưa đồng ý.</span>}
        <button className="ck-ask" type="button" disabled={sending} onClick={() => void ask(item.assignmentId, versionId)}>
          {retryKey ? "Thử lại" : label}
        </button>
      </div>
    );
  }
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    api
      .assignments(abort.signal)
      .then((result) => {
        if (!abort.signal.aborted) {
          setItems(result);
          setError("");
        }
      })
      .catch((failure) => {
        if (!abort.signal.aborted) setError(gameplayError(failure));
      });
    return () => abort.abort();
  }, [api, retry]);

  const open = sortIncompleteFirst(
    items?.filter((item) => item.state === "OPEN" && item.source === "TEACHER") ?? [],
  );
  const home = sortIncompleteFirst(
    items?.filter((item) => item.state === "OPEN" && item.source === "GUARDIAN") ?? [],
  );
  const hasAnyOpen = open.length > 0 || home.length > 0;
  const greeting = `Chào ${name}!`;
  const lead = hasAnyOpen ? "Hôm nay mình chơi gì nào?" : "Cùng xem cô giao gì nhé.";

  return (
    <main className="ck-main">
      <div className="ck-hello">
        <div>
          <h1 className="ck-helloTitle">{greeting}</h1>
          <p className="ck-helloLead">{lead}</p>
        </div>
        {canSpeak && <SayButton text={`${greeting} ${lead}`} speak={speak} />}
      </div>

      {(hasPending || notice) && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span role="status">{notice || "Con đang chờ cô trả lời."}</span>
          {hasPending && (
            <button type="button" className="ck-ask" disabled={sending} onClick={() => watcher.current?.check()}>
              Kiểm tra ngay
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="ck-error" role="alert">
          <span>{error}</span>
          <button type="button" className="ck-retry" onClick={() => setRetry((n) => n + 1)}>Tải lại</button>
        </div>
      )}

      {!items && !error && (
        <div className="ck-stack" role="status" aria-label="Đang tải bài của con">
          <div className="ck-skeleton" />
          <div className="ck-skeleton" />
        </div>
      )}

      {items && !hasAnyOpen && !closed.length && <Empty canSpeak={canSpeak} speak={speak} />}

      {open.length > 0 && (
        <section className="ck-section" aria-labelledby="open-heading">
          <h2 id="open-heading" className="ck-sectionTitle">
            <Star filled /> Bài cô giao
          </h2>
          <div className="ck-stack">
            {open.map((item) => (
              <OpenCard replay={replay} key={item.assignmentId} item={item} canSpeak={canSpeak} speak={speak} />
            ))}
          </div>
        </section>
      )}

      {home.length > 0 && (
        <section className="ck-section" aria-labelledby="home-heading">
          <h2 id="home-heading" className="ck-sectionTitle">
            <Star filled /> Bố mẹ chọn
          </h2>
          <div className="ck-stack">
            {home.map((item) => (
              <OpenCard replay={replay} key={item.assignmentId} item={item} canSpeak={canSpeak} speak={speak} />
            ))}
          </div>
        </section>
      )}
      {closed.length > 0 && (
        <details className="ck-section ck-expired">
          <summary className="ck-sectionTitle">Bài đã hết hạn ({closed.length})</summary>
          <div className="ck-stack">
            {closed.map((item) => {
              const pending = requestsOf(item).some(r => !r.versionId && r.status === "PENDING");
              return (
                <article key={item.assignmentId} className="ck-card ck-closed">
                  <div className="ck-closedRow">
                    <h3 className="ck-cardTitle">{item.title}</h3>
                    {(pending || item.games.some(g => g.remainingPlays !== 0)) && replay(item)}
                  </div>
                  {item.games.filter(g => g.remainingPlays === 0).map(g => (
                    <div key={g.versionId} className="ck-closedRow ck-cardBody">
                      <strong>{g.name}</strong>
                      {replay(item, g.versionId)}
                    </div>
                  ))}
                </article>
              );
            })}
          </div>
        </details>
      )}
    </main>
  );
}

function Empty({ canSpeak, speak }: { canSpeak: boolean; speak: (text: string) => void }) {
  const text = "Cô chưa giao bài nào. Con quay lại sau nhé!";
  return (
    <div className="ck-empty">
      <svg className="ck-emptyArt" viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="84" r="52" fill="#ffd66b" />
        <circle cx="80" cy="84" r="52" fill="none" stroke="#e8a91d" strokeWidth="4" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <rect key={angle} x="77" y="8" width="6" height="16" rx="3" fill="#ffc02e" transform={`rotate(${angle} 80 84)`} />
        ))}
        <path d="M60 80q6-6 12 0M88 80q6-6 12 0" fill="none" stroke="#183829" strokeWidth="4" strokeLinecap="round" />
        <path d="M66 100q14 10 28 0" fill="none" stroke="#183829" strokeWidth="4" strokeLinecap="round" />
        <circle cx="58" cy="94" r="5" fill="#ff9e7a" opacity="0.6" />
        <circle cx="102" cy="94" r="5" fill="#ff9e7a" opacity="0.6" />
      </svg>
      <p className="ck-emptyTitle">Chưa có bài mới</p>
      <p className="ck-emptyText">{text}</p>
      {canSpeak && <SayButton text={text} speak={speak} />}
    </div>
  );
}

function Stars({ games }: { games: ChildAssignmentGame[] }) {
  const done = games.filter((game) => game.completed).length;
  return (
    <span className="ck-stars" role="img" aria-label={progressSentence(done, games.length)}>
      {games.map((game) => (
        <Star key={game.versionId} filled={game.completed} />
      ))}
    </span>
  );
}

function OpenCard({ item, canSpeak, speak,replay }: { replay:(item:ChildAssignment,versionId?:string)=>React.ReactNode; item: ChildAssignment; canSpeak: boolean; speak: (text: string) => void }) {
  const [now] = useState(() => new Date());
  const [expanded, setExpanded] = useState(false);
  const deadline = deadlineLabel(item.playableUntil, now);
  const done = item.games.filter((game) => game.completed).length;
  const allDone = item.games.length > 0 && done === item.games.length;
  const sentence = [item.title, progressSentence(done, item.games.length), deadline?.text].filter(Boolean).join(". ");
  const bodyId = `body-${item.assignmentId}`;

  return (
    <article className="ck-card" aria-labelledby={`a-${item.assignmentId}`}>
      <div className="ck-cardHead">
        <button
          type="button"
          className="ck-cardToggle"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded((open) => !open)}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3 id={`a-${item.assignmentId}`} className="ck-cardTitle">{item.title}</h3>
            <div className="ck-meta">
              <Stars games={item.games} />
              {deadline && (
                <span className="ck-chip" data-urgent={deadline.urgent}>
                  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M9 5v4l2.5 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                  {deadline.text}
                </span>
              )}
            </div>
          </div>
        </button>
        <div className="ck-cardActions">
          {canSpeak && <SayButton text={sentence} speak={speak} />}
          <button
            type="button"
            className="ck-expand"
            aria-expanded={expanded}
            aria-controls={bodyId}
            aria-label={expanded ? `Thu gọn ${item.title}` : `Mở ${item.title}`}
            onClick={() => setExpanded((open) => !open)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      {expanded && (
        <div id={bodyId} className="ck-cardBody">
          <ul className="ck-games">
            {item.games.map((game) => (
              <li key={game.versionId}>
                <GameTile assignmentId={item.assignmentId} game={game}
                  request={game.remainingPlays === 0 ? replay(item, game.versionId) : null} />
              </li>
            ))}
          </ul>
          {allDone && (
            <p className="ck-done">
              <Star filled /> Giỏi quá! Con làm xong hết rồi.
            </p>
          )}
        </div>
      )}
    </article>
  );
}

function GameTile({ assignmentId, game, request }: {
  assignmentId: string;
  game: ChildAssignmentGame;
  request: React.ReactNode;
}) {
  const inner = (
    <>
      <span className="ck-emblem" aria-hidden="true">
        <GameSymbol type={game.gameType} />
        {game.completed && (
          <span className="ck-badge" aria-hidden="true">
            <svg viewBox="0 0 52 52" width="52" height="52">
              <circle cx="26" cy="26" r="23" fill="#ffc02e" stroke="#fff" strokeWidth="4" />
              <path d="M26 13l3.6 7.4 8.1 1.1-5.9 5.6 1.4 8-7.2-3.9-7.2 3.9 1.4-8-5.9-5.6 8.1-1.1Z" fill="#fff" />
            </svg>
          </span>
        )}
      </span>
      <span className="ck-gameInfo">
        <span className="ck-tileName">{game.name}</span>
        {game.remainingPlays != null && (
          <span className="ck-balance">
            <span>Đã chơi {game.completedPlays ?? 0} lần</span>
            <strong>Còn {game.remainingPlays} lượt</strong>
          </span>
        )}
      </span>
      {request || <span className="ck-play">
        {game.available ? (
          <>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.8v10.4L12 7Z" fill="currentColor" /></svg>
            {game.completed ? "Chơi lại" : "Chơi"}
          </>
        ) : (
          "Chưa chơi được"
        )}
      </span>}
    </>
  );
  const label = `${game.name}, trò ${gameTypeLabels[game.gameType].toLowerCase()}${game.completed ? ", con đã xong" : ""}`;
  if (!game.available || game.remainingPlays === 0)
    return (
      <div className="ck-tile" data-type={game.gameType} data-off={!request}>
        {inner}
      </div>
    );
  return (
    <Link
      className="ck-tile"
      data-type={game.gameType}
      data-done={game.completed}
      href={{ pathname: `/child/games/${game.versionId}`, query: { assignmentId } }}
      aria-label={game.remainingPlays == null ? label : `${label}, còn ${game.remainingPlays} lượt`}
    >
      {inner}
    </Link>
  );
}
