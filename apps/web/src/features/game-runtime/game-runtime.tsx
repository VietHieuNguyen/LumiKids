"use client";

import {
  useEffect,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  gameContentSchema,
  quantityBoard,
  withLegacyInstruction,
  currentVoiceInstruction,
  getGameProgress,
  getHintTargets,
  isAnswerInteraction,
  nextHintTarget,
} from "@lumikids/shared";
import type { GameAction, GameContent, VisualBounds } from "@lumikids/shared";
import { createGameController } from "./model/controller";
import type { RuntimeCallbacks } from "./model/controller";
import type {
  ResolvedAssetUrls,
  AssetRevisions,
  AssetErrorHandler,
} from "./components/types";
import { gameRegistry } from "./registry";
import { readableGameText } from "./components/display-text";
import type { CSSProperties } from "react";
import { gameSceneTheme, SCENE_BACKGROUNDS } from "./model/backgrounds";
import { GameSymbol } from "./components/game-symbol";
import { GameMusic } from "./components/game-music";
import { CorrectAnswerMascot } from "./components/correct-answer-mascot";
import { GameCompletion } from "./components/game-completion";
import { useSpeech } from "../../lib/use-speech";
import voices from "../../lib/game-voices";
import { VoiceInstructionButton } from "./components/voice-instruction-button";

export interface GameRuntimeProps extends RuntimeCallbacks {
  content: GameContent;
  practice?: { version: 1 | 2; difficulty: string };
  onRest?: (value: boolean) => void;
  assetUrls: ResolvedAssetUrls;
  assetBounds?: Readonly<Record<string, VisualBounds | null>>;
  assetRevisions?: AssetRevisions;
  paused?: boolean;
  mode?: "PREVIEW" | "PLAY";
  /** Start covering the whole window (no browser-fullscreen gesture needed). */
  defaultExpanded?: boolean;
  onAssetError?: AssetErrorHandler;
  onReset?: () => void;
  completionHref?: string;
}

function useGameFullscreen(defaultExpanded: boolean) {
  const target = useRef<HTMLElement>(null);
  const [native, setNative] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  useEffect(() => {
    const update = () =>
      setNative(
        document.fullscreenElement !== null &&
          document.fullscreenElement === target.current,
      );
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [expanded]);
  async function toggle() {
    if (native || expanded) {
      setExpanded(false);
      if (document.fullscreenElement) await document.exitFullscreen();
      return;
    }
    try {
      await target.current?.requestFullscreen?.();
    } catch {
      // Handled below: no element fullscreen means a window-sized overlay.
    }
    if (!document.fullscreenElement) setExpanded(true);
  }
  return { target, active: native || expanded, toggle };
}

function GameRun({
  content: original,
  practice,
  onRest,
  assetUrls,
  assetBounds,
  assetRevisions,
  paused: unavailable = false,
  mode = "PREVIEW",
  defaultExpanded = false,
  onInteraction,
  onComplete,
  onReset,
  onAssetError,
  completionHref = "/child/games",
}: GameRuntimeProps) {
  const {
    target: fullscreenTarget,
    active: fullscreenActive,
    toggle: toggleFullscreen,
  } = useGameFullscreen(defaultExpanded);
  const [controller] = useState(() => createGameController(original, {}, undefined, practice));
  const content = controller.content;
  const pauseDialog = useRef<HTMLDialogElement>(null);
  const [resting, setResting] = useState(false);
  const [tooSmall, setTooSmall] = useState(false);
  useEffect(() => {
    const viewport = window.matchMedia("(min-width: 320px) and (min-height: 568px), (min-width: 568px) and (min-height: 320px)");
    const update = () => setTooSmall(!viewport.matches);
    update();
    viewport.addEventListener("change", update);
    return () => viewport.removeEventListener("change", update);
  }, []);
  const blocked = mode === "PLAY" && !unavailable && tooSmall;
  const paused = unavailable || resting || blocked;
  const { speak, stop: stopSpeech, isSpeaking, status: speechStatus } = useSpeech((text) => {
    const id = voices[text as keyof typeof voices];
    return typeof id === "string" ? new Audio(`/audio/vi/${id}.mp3`) : null;
  });
  const [started, setStarted] = useState(mode === "PREVIEW");
  const [displayedSequence, setDisplayedSequence] = useState<string | null>(
    content.gameType === "QUANTITY_COMPARISON_CHANGE" ? content.questions[0].id : content.gameType === "PATTERN" ? content.sequences[0]?.id ?? null : (content.gameType === "SPATIAL_POSITION" || content.gameType === "SHAPE_RECOGNITION" || content.gameType === "CLOCK_TIME") ? content.questions[0]?.id ?? null : (content.gameType === "NON_STANDARD_MEASUREMENT" || content.gameType === "TIME_SEQUENCE") ? content.stages[0].id : null,
  );
  const lastReadSequence = useRef<string | null>(null);
  const onDisplayedSequence = useCallback((id: string) => {
    if (displayedSequence !== id) stopSpeech();
    setDisplayedSequence(id);
  }, [displayedSequence, stopSpeech]);
  const [mascotEvent, setMascotEvent] = useState<{ id: string; result: "CORRECT" | "INCORRECT" } | null>(null);
  const effectAudio = useRef<HTMLAudioElement | null>(null);
  const mascotResult = useRef<"CORRECT" | "INCORRECT" | null>(null);
  const mascotBusy = useRef(false);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dismissMascot = useCallback(() => {
    mascotBusy.current = false;
    clearTimeout(feedbackTimer.current);
    effectAudio.current?.pause();
    setMascotEvent(null);
  }, []);
  useLayoutEffect(() => {
    controller.setCallbacks({ onInteraction: (event) => {
      // A hint has no result: no mascot, sound or spoken line, only the light-up on the board.
      // Preview plays the same sound and spoken line (the teacher hears what a child hears); only the mascot is play-only.
      if (isAnswerInteraction(event) && (!mascotBusy.current || mascotResult.current !== event.result)) {
        const isPlay = mode === "PLAY";
        stopSpeech();
        if (isPlay) {
          mascotBusy.current = true;
          mascotResult.current = event.result;
          setMascotEvent({ id: event.eventId, result: event.result });
        }
        effectAudio.current?.pause();
        const sound = new Audio(`/audio/effect/${event.result === "CORRECT" ? "correct" : "incorrect"}.mp3`);
        sound.volume = event.result === "CORRECT" ? 0.55 : 0.4;
        effectAudio.current = sound;
        void sound.play().catch(() => {});
        // A short spoken line after the sound, so a child who cannot read still hears the result.
        clearTimeout(feedbackTimer.current);
        const line = event.result === "CORRECT" ? ["Giỏi quá!", "Đúng rồi!", "Con làm tốt lắm!"][event.attemptIndex % 3] : "Con thử lại nhé!";
        feedbackTimer.current = setTimeout(() => speak(line), 700);
      }
      onInteraction?.(event);
    }, onComplete });
  }, [controller, mode, onInteraction, onComplete, stopSpeech, speak]);
  useEffect(() => {
    const stop = () => { clearTimeout(feedbackTimer.current); effectAudio.current?.pause(); };
    const visibility = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);
  const [state, setState] = useState(controller.getState);
  useEffect(() => {
    if (paused || state.completed || !started) { clearTimeout(feedbackTimer.current); stopSpeech(); }
  }, [paused, state.completed, started, stopSpeech]);
  useEffect(() => {
    if (mode !== "PLAY" || !started || paused || state.completed || mascotEvent || !displayedSequence
      || lastReadSequence.current === displayedSequence) return;
    lastReadSequence.current = displayedSequence;
    if ((content.gameType === "QUANTITY_COMPARISON_CHANGE" && content.questions.some(q=>q.id===displayedSequence)) || content.gameType === "NON_STANDARD_MEASUREMENT" || content.gameType === "SPATIAL_POSITION" || content.gameType === "SHAPE_RECOGNITION" || content.gameType === "CLOCK_TIME" || content.gameType === "TIME_SEQUENCE" || (content.gameType === "PATTERN" && content.sequences.find((entry) => entry.id === displayedSequence)?.instruction))
      speak(currentVoiceInstruction(content, displayedSequence));
  }, [mode, started, paused, state.completed, mascotEvent, displayedSequence, content, speak]);
  const [round, setRound] = useState(0);
  const headingId = useId();
  const [presentationSeed, setPresentationSeed] = useState(headingId);
  useEffect(() => {
    if (content.gameType !== "MATCHING") return;
    // Client entropy after hydration; keep the same layout across URL renewals/pauses.
    const frame = requestAnimationFrame(() =>
      setPresentationSeed(crypto.randomUUID()),
    );
    return () => cancelAnimationFrame(frame);
  }, [content.gameType]);
  const progress = getGameProgress(content, state);
  const registration = gameRegistry[content.gameType];
  const theme = gameSceneTheme(content.gameType);
  function act(action: GameAction) {
    if (paused || !started) return;
    // Commit synchronously in controller, publish UI outside a React state updater.
    try {
      controller.dispatch(action);
    } finally {
      setState(controller.getState());
    }
  }
  function reset() {
    stopSpeech();
    lastReadSequence.current = null;
    if(content.gameType === "QUANTITY_COMPARISON_CHANGE") setDisplayedSequence(content.questions[0].id);
    setStarted(mode === "PREVIEW");
    dismissMascot();
    if (content.gameType === "MATCHING")
      setPresentationSeed(crypto.randomUUID());
    setState(controller.reset());
    setRound((value) => value + 1);
    onReset?.();
  }
  const last = state.lastInteraction;
  const answer = last && isAnswerInteraction(last) ? last : null;
  const hint =
    last?.actionType === "REQUEST_HINT"
      ? (getHintTargets(content).find((target) => target.taskId === last.sourceId) ?? null)
      : null;
  const nextHint = nextHintTarget(content, state);
  const feedback = paused
    ? "loading"
    : state.completed
      ? "complete"
      : hint
        ? "hint"
        : answer?.result === "CORRECT"
          ? "correct"
          : answer
            ? "incorrect"
            : "ready";
  const feedbackStyle = {
    loading: "bg-amber-50 text-amber-900",
    ready: "bg-amber-50 text-amber-900",
    hint: "bg-sky-50 text-sky-900",
    complete: "bg-emerald-50 text-emerald-800",
    correct: "bg-emerald-50 text-emerald-800",
    incorrect: "bg-rose-50 text-rose-800",
  }[feedback];
  const feedbackSymbol = { loading: "◌", ready: "✦", hint: "☀", complete: "★", correct: "✓", incorrect: "↻" }[feedback];
  const feedbackText = {
    loading: "Đang chờ ảnh sẵn sàng để tiếp tục.",
    ready: "Con đã sẵn sàng chưa? Cùng bắt đầu nhé!",
    hint:
      content.gameType === "COUNTING"
        ? "Gợi ý: con đếm lần lượt những hình đang sáng nhé!"
        : content.gameType === "PATTERN"
          ? "Gợi ý: những hình đang sáng lặp lại thành nhịp. Con đọc theo nhịp rồi tìm hình tiếp theo nhé!"
        : "Gợi ý: con nhìn hình đang sáng và nơi đang sáng nhé!",
    complete: "✓ Giỏi lắm! Con đã hoàn thành trò chơi.",
    correct: "✓ Đúng rồi! Con tiếp tục nhé.",
    incorrect: "↻ Chưa đúng rồi. Con thử lại nhé!",
  }[feedback];
  const task = currentVoiceInstruction(content, displayedSequence);
  const recorded = Object.hasOwn(voices, task.trim());
  const clock = content.gameType === "CLOCK_TIME"
    ? content.questions.find(q => q.id === displayedSequence) ?? content.questions[0] : null;
  const showTask = clock || content.gameType === "SPATIAL_POSITION" ||
    (content.gameType === "TIME_SEQUENCE" && content.stages.some(s => s.id === displayedSequence && s.mode === "DAILY_TIMELINE")) ||
    speechStatus === "error" || (!recorded && (speechStatus === "unsupported" || speechStatus === "no-voice"));
  function readInstruction() {
    clearTimeout(feedbackTimer.current);
    effectAudio.current?.pause();
    speak(task);
  }
  function start() {
    lastReadSequence.current = displayedSequence;
    setStarted(true);
    readInstruction();
  }
  return (
    <section
      ref={fullscreenTarget}
      aria-labelledby={headingId}
      data-game-design="hanging-cards-v1"
      style={
        {
          "--game-scene": `url("${SCENE_BACKGROUNDS[theme]}")`,
        } as CSSProperties
      }
      className={`game-picture-only overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm ${fullscreenActive && !unavailable ? "is-expanded" : ""} ${content.gameType === "CLASSIFICATION" ? "game-runtime-classification" : `game-runtime-playful game-runtime-${content.gameType.toLowerCase()}`}`}
    >
      {blocked && (
        <div className="game-size-notice" role="status">
          <strong>Hiện trò chơi không hỗ trợ trên màn hình này.</strong>
          <p>Xoay máy hoặc mở rộng cửa sổ để tiếp tục.</p>
          {!defaultExpanded && <button type="button" className="asset-button-secondary" onClick={() => void toggleFullscreen()}>Thu nhỏ</button>}
          {onRest && <a className="asset-button-secondary" href={completionHref}>Về danh sách</a>}
        </div>
      )}
      {onRest && (
        <dialog ref={pauseDialog} className="m-auto w-[min(90vw,22rem)] rounded-3xl bg-white p-6 text-center text-ink shadow-xl backdrop:bg-black/50"
          aria-label="Tạm nghỉ" onClose={() => {setResting(false); onRest(false);}}>
          <h2 className="font-display text-xl font-bold">Mình nghỉ một chút nhé!</h2>
          <p className="my-4 text-sm">Nếu về danh sách, lần sau con sẽ chơi lại từ đầu.</p>
          <button type="button" className="asset-button-primary w-full" onClick={() => pauseDialog.current?.close()}>Chơi tiếp</button>
          <button type="button" className="asset-button-secondary mt-3 w-full" onClick={() => {pauseDialog.current?.close(); reset();}}>Chơi lại</button>
          <a className="asset-button-secondary mt-3 w-full" href={completionHref}>Dừng và về danh sách</a>
        </dialog>
      )}
      {mode === "PLAY" && state.completed && <GameCompletion continueHref={completionHref} />}
      {mascotEvent && !state.completed && <CorrectAnswerMascot key={mascotEvent.id} result={mascotEvent.result} onDone={dismissMascot} />}
      <header className="border-b border-slate-100 px-5 py-6 sm:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            {mode === "PREVIEW" ? "Chơi thử" : "Trò chơi"} ·{" "}
            {registration.label}
          </span>
          {content.gameType !== "QUANTITY" && content.gameType !== "QUANTITY_COMPARISON_CHANGE" && content.gameType !== "TIME_SEQUENCE" && content.gameType !== "SPATIAL_POSITION" && (
          <button
            type="button"
            className="asset-button-secondary game-hint-button"
            disabled={paused || !started || !nextHint}
            title={nextHint ? "Gợi ý (mỗi câu một lần)" : "Đã dùng hết gợi ý"}
            onClick={() => nextHint && act({ actionType: "REQUEST_HINT", sourceId: nextHint.taskId })}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3Z" />
            </svg>
            <span className="sr-only">{nextHint ? "Gợi ý" : "Hết gợi ý"}</span>
          </button>
          )}
          {mode === "PLAY" && !started && (
            <button type="button" className="asset-button-primary" style={{ minHeight: 48 }} disabled={paused} onClick={start}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m8 4 13 8-13 8Z" /></svg>
              Bắt đầu
            </button>
          )}
          {onRest && started && !state.completed && (
            <button type="button" aria-label="Tạm nghỉ" title="Tạm nghỉ" className="asset-button-secondary"
              onClick={() => {dismissMascot(); stopSpeech(); setResting(true); onRest(true); pauseDialog.current?.showModal();}}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                <rect x="4" y="3" width="4" height="14" rx="1"/><rect x="12" y="3" width="4" height="14" rx="1"/>
              </svg>
            </button>
          )}
          <VoiceInstructionButton status={recorded && speechStatus !== "speaking" && speechStatus !== "error" ? "ready" : speechStatus} disabled={paused || !started || state.completed}
            onReplay={() => readInstruction()} />
          {mode === "PLAY" && <GameMusic gameType={content.gameType} paused={paused || !started || state.completed} ducked={isSpeaking} target={fullscreenTarget} />}
          <button
            type="button"
            className="asset-button-secondary"
            aria-label={fullscreenActive ? "Thu nhỏ" : "Toàn màn hình"}
            aria-pressed={fullscreenActive}
            onClick={() => void toggleFullscreen()}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {fullscreenActive ? (
                <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
              ) : (
                <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />
              )}
            </svg>
            <span className="sr-only">
              {fullscreenActive ? "Thu nhỏ" : "Toàn màn hình"}
            </span>
          </button>
          {(!onRest || state.completed) && <button
            type="button"
            className="asset-button-secondary"
            aria-label="Chơi lại"
            onClick={reset}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 10a9 9 0 1 1 1 7M3 4v6h6" />
            </svg>
            <span className="sr-only">Chơi lại</span>
          </button>}
        </div>
        <h2
          id={headingId}
          className="text-xl font-bold leading-8 text-slate-900 sm:text-2xl"
        >
          {readableGameText(content.instruction)}
        </h2>
        <div className="mt-5 flex items-center gap-4">
          <span className="game-mode-emblem" aria-hidden="true">
            <GameSymbol type={content.gameType} />
          </span>
          {mode === "PLAY" && progress.total <= 8 && progress.total > 1 ? (
            <span role="progressbar" aria-label="Tiến độ hoàn thành" aria-valuenow={progress.correct}
              aria-valuemin={0} aria-valuemax={progress.total} className="flex min-w-0 flex-1 justify-center gap-1">
              {Array.from({length:progress.total},(_,i) => (
                <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className="w-6 min-w-0"
                  fill={i<progress.correct ? "#ffc43b" : "#fff"} stroke={i<progress.correct ? "#a45e06" : "#78978b"} strokeWidth="1.6">
                  <path d="M12 2 15 8 22 9 17 14 18 21 12 18 6 21 7 14 2 9 9 8Z"/>
                </svg>
              ))}
            </span>
          ) : <progress
            aria-label="Tiến độ hoàn thành"
            max={progress.total}
            value={progress.correct}
            className="game-progress h-3 flex-1"
          />}
          <span className="game-progress-count text-sm font-semibold text-slate-600">
            {progress.correct}/{progress.total}
          </span>
        </div>
      </header>
      {showTask && started && !state.completed && (
        <p className="game-voice-fallback">
          {clock ? `Đặt đồng hồ lúc ${clock.hour || 12}:${String(clock.minute).padStart(2, "0")}` : task}
        </p>
      )}
      <div className="game-forest-scene" data-scene-theme={theme}>
        <fieldset
          disabled={paused || !started}
          aria-label="Thao tác trò chơi"
          className="min-w-0 px-5 py-6 sm:px-8 disabled:opacity-60"
          key={content.gameType === "QUANTITY" && content.mode === "MERGE" ? `${round}:${progress.correct}` : content.gameType === "QUANTITY" || content.gameType === "QUANTITY_COMPARISON_CHANGE" || content.gameType === "NON_STANDARD_MEASUREMENT" || content.gameType === "CLOCK_TIME" || content.gameType === "SPATIAL_POSITION" || content.gameType === "TIME_SEQUENCE" ? round : `${round}:${unavailable}`}
        >
          {registration.render({
            presentationSeed,
            content: content.gameType === "QUANTITY" ? quantityBoard(content,progress.correct) : content,
            state,
            assetUrls,
            assetBounds,
            assetRevisions,
            onAction: act,
            onAssetError,
            hint,
            onDisplayedSequence,
            onDisplayedQuestion:onDisplayedSequence,
            onReadInstruction: () => speak(currentVoiceInstruction(content, displayedSequence)),
          })}
        </fieldset>
      </div>
      <div
        role="status"
        data-feedback={feedback}
        aria-live="polite"
        aria-atomic="true"
        className={`mx-5 mb-6 min-h-16 rounded-2xl px-5 py-4 text-center text-base font-semibold sm:mx-8 ${feedbackStyle}`}
      >
        <span aria-hidden="true" className="game-feedback-symbol">
          {feedbackSymbol}
        </span>
        <span key={state.attemptCount} className="sr-only">
          {feedbackText}
        </span>
      </div>
    </section>
  );
}

export function GameRuntime(props: GameRuntimeProps) {
  const validation = useMemo(
    () => gameContentSchema.safeParse(withLegacyInstruction(props.content)),
    [props.content],
  );
  if (!validation.success)
    return (
      <p role="alert" className="asset-error">
        Nội dung trò chơi không hợp lệ. Vui lòng kiểm tra schema và đáp án.
      </p>
    );
  // Content changes start a fresh run; changed URL/callback props preserve progress.
  return (
    <GameRun
      key={JSON.stringify([validation.data, props.practice])}
      {...props}
      content={validation.data}
    />
  );
}
