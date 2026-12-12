"use client";
import { SpatialPositionOptions } from "./spatial-position-options";
import type { SpatialQuestionDraft } from "./spatial-position-options";
import { useSpatialAssets } from "./use-spatial-assets";
import {
  INITIAL_TIME_SEQUENCE_STAGES,
  TimeSequenceOptionsForm,
  TimeSequenceWarnings,
  TimeSequenceEditor,
  timeSequenceStageSpecs,
  timeSequenceStagesIssue,
} from "./time-sequence-options";
import type { TimeSequenceStageDraft } from "./time-sequence-options";
import { useTimeSequenceAssets } from "./use-time-sequence-assets";
import { ClockOptionsForm, clockTimesFromText } from "./clock-options";
import { ShapePickOptionsForm, ShapeGenerationWarnings, shapePickIssue } from "./shape-options";
import { useShapeAssets } from "./use-shape-assets";
import { MatchingPickOptionsForm, matchingPickIssue } from "./matching-options";
import { matchingPrompt } from "./matching-assets";
import { MatchingKindPicker } from "./color-matching-options";
import { useMatchingAssets } from "./use-matching-assets";

import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { FormEvent } from "react";
import { fixedDifficulty, getClassificationCorrectGroupIds, matchingColorAgeGroupId } from "@lumikids/shared";
import type { GameDifficulty, GameType, MatchingOptions, PatternRule, SavedGameDetail, ShapePickOptions } from "@lumikids/shared";
import { GamePreview } from "../game-preview/game-preview";
import { GameGenerationApi } from "./api";
import { createGameCreationController } from "./controller";
import { MAX_GAME_PROMPT_LENGTH } from "./types";
import { GameLibraryApi } from "../game-library/api";
import { SaveGamePanel } from "../game-library/save-game-panel";
import { GameSymbol } from "../game-runtime/components/game-symbol";
import { CreatorIllustration } from "./creator-illustration";
import { QuantityOptionsForm } from "./quantity-options";
import type { QuantityOptions } from "@lumikids/shared";
import { useMeasurementAssets } from "./use-measurement-assets";
import { canGenerateMeasurement } from "./measurement-assets";
import { MeasurementOptionsForm } from "./measurement-options";
import { PatternOptions } from "./pattern-options";
import { useReferenceAssets } from "./use-reference-assets";
import { ClassificationPickOptionsForm, classificationPickIssue, classificationPickOptions } from "./classification-pick-options";
import type { ClassificationPickDraft } from "./classification-pick-options";
import {
  ComparisonChangeOptionsForm,
  INITIAL_COMPARISON_QUESTIONS,
  comparisonPickIssue,
  comparisonPickOptions,
} from "./comparison-change-options";
import type { ComparisonQuestionDraft } from "./comparison-change-options";
import { useComparisonAssets } from "./use-comparison-assets";

export const gameCreationOptions: {
  type: GameType;
  label: string;
  description: string;
  example: string;
}[] = [
  { type: "SPATIAL_POSITION", label: "Vị trí trong không gian", description: "Chỉ số 47: kéo con vật tới vị trí so với hộp carton. Tối đa 5 phiên.", example: "Hãy dùng học liệu con sư tử, sắp xếp vị trí của nó ở phía trước vật chuẩn." },
  { type: "TIME_SEQUENCE", label: "Thứ tự thời gian", description: "Chỉ số 48: thiết lập màn Chuyến tàu 7 ngày và Nhật ký 3 ngày từ học liệu có sẵn. Không dùng AI.", example: "Thứ tự thời gian" },
  { type: "NON_STANDARD_MEASUREMENT", label: "Đo lường", description: "Chỉ số 44: đo chiều dài, chiều cao và đong nước.", example: "Đo lường" },
  { type: "CLOCK_TIME", label: "Xem giờ", description: "Chỉ số 49: nhập giờ cho từng câu, bé quay kim giờ và kim phút. Không dùng AI.", example: "Xem giờ" },
  { type: "SHAPE_RECOGNITION", label: "Nhận biết hình", description: "Chỉ số 45: chọn chế độ hình phẳng/khối và đồ vật quen thuộc từ kho. Không dùng AI.", example: "Nhận biết hình" },
  { type: "QUANTITY_COMPARISON_CHANGE", label: "So sánh · Thêm · Bớt", description: "Chỉ số 43: thiết lập 1–5 phiên So sánh, Thêm hoặc Bớt từ học liệu có sẵn. Không dùng AI.", example: "So sánh, thêm, bớt" },
  { type: "QUANTITY", label: "Tách / Gộp số lượng", description: "Chuẩn 15 - Chỉ số 42, kéo quả vào giỏ trong phạm vi 10.", example: "Tách hoặc gộp quả vào giỏ" },
  {
    type: "COUNTING",
    label: "Đếm số lượng",
    description: "Đếm toàn bộ, đếm theo màu hoặc chỉ một loại đối tượng.",
    example:
      "Tạo trò chơi đếm 5 quả táo, cho trẻ chọn đáp án đúng từ 3 lựa chọn.",
  },
  {
    type: "MATCHING",
    label: "Ghép cặp",
    description: "Chỉ số 51: ghép con vật với bóng, hoặc nối dây hai màu giống nhau. Không dùng AI.",
    example: "Ghép cặp bóng",
  },
  {
    type: "CLASSIFICATION",
    label: "Phân loại",
    description: "Chỉ số 51: chọn tối đa 10 con vật và nơi sống của từng con. Không dùng AI.",
    example: "Phân loại",
  },
  {
    type: "PATTERN",
    label: "Sắp xếp theo quy tắc",
    description: "Tìm hình tiếp theo của dãy lặp lại. Không dùng AI, tạo ngay.",
    example: "Dãy thỏ và gà con",
  },
];
interface GameCreatorProps {
  libraryApi?: GameLibraryApi | null;
  libraryHref?: string;
  api: GameGenerationApi;
  onUnauthorized: () => void;
  familyMode?: boolean;
  defaultAgeGroupId?: string;
  onSaved?: (saved: SavedGameDetail) => void;
  onCancel?: () => void;
}
export function GameCreator({
  api,
  onUnauthorized,
  libraryApi,
  libraryHref = "/teacher/games",
  familyMode = false,
  defaultAgeGroupId,
  onSaved,
  onCancel,
}: GameCreatorProps) {
  const [measurement, setMeasurement] = useState<import("./types").MeasurementGenerationOptions>({ stages: ["HORIZONTAL_LENGTH"], difficulty: "EASY" });
  const [clockTimes, setClockTimes] = useState<string[]>(["1:00"]);
  const clock = useMemo(() => clockTimesFromText(clockTimes), [clockTimes]);
  const [gameType, setGameType] = useState<GameType>(familyMode ? "MATCHING" : "COUNTING");
  const visibleOptions = useMemo(
    () => (familyMode ? gameCreationOptions.filter((option) => option.type !== "COUNTING") : gameCreationOptions),
    [familyMode],
  );
  const [spatialQuestions, setSpatialQuestions] = useState<SpatialQuestionDraft[]>([{ id: "q1", animalAssetId: "", zoneId: "FRONT" }]);
  const spatialAssets = useSpatialAssets(api, gameType === "SPATIAL_POSITION");
  const spatialPosition = useMemo(() => ({ questions: spatialQuestions.map(({ animalAssetId, zoneId }) => ({ animalAssetId, zoneId })) }), [spatialQuestions]);
  const measurementAssets = useMeasurementAssets(api, gameType === "NON_STANDARD_MEASUREMENT");
  const referenceAssets = useReferenceAssets(api, gameType === "CLASSIFICATION");
  const comparisonAssets = useComparisonAssets(api, gameType === "QUANTITY_COMPARISON_CHANGE");
  const shapeAssets = useShapeAssets(api, gameType === "SHAPE_RECOGNITION");
  const [matching, setMatching] = useState<MatchingOptions>({ sourceAssetIds: [] });
  const matchingAssets = useMatchingAssets(api, gameType === "MATCHING" && "sourceAssetIds" in matching);
  const timeSequenceAssets = useTimeSequenceAssets(api, gameType === "TIME_SEQUENCE");
  const [classificationRows, setClassificationRows] = useState<ClassificationPickDraft[]>([{ id: "p1", animalAssetId: "", environmentAssetIds: [] }, { id: "p2", animalAssetId: "", environmentAssetIds: [] }]);
  const classification = useMemo(() => classificationPickOptions(classificationRows), [classificationRows]);
  const [comparisonRows, setComparisonRows] = useState<ComparisonQuestionDraft[]>(INITIAL_COMPARISON_QUESTIONS);
  const comparisonChange = useMemo(() => comparisonPickOptions(comparisonRows), [comparisonRows]);
  const [shapeRecognition, setShapeRecognition] = useState<ShapePickOptions>({ mode: "FLAT_SHAPE", objectAssetIds: [] });
  const [timeSequenceDrafts, setTimeSequenceDrafts] = useState<TimeSequenceStageDraft[]>(INITIAL_TIME_SEQUENCE_STAGES);
  const timeSequence = useMemo(() => ({ stages: timeSequenceStageSpecs(timeSequenceDrafts) }), [timeSequenceDrafts]);
  const [quantity,setQuantity] = useState<QuantityOptions>({mode:"MERGE",fruits:[{name:"táo",available:2,required:1},{name:"dâu tây",available:1,required:1},{name:"cam",available:4,required:3}],splitCounts:[2,3]});
  const [prompt, setPrompt] = useState("");
  const [patternRules, setPatternRules] = useState<PatternRule[]>(["AB"]);
  const [sequenceCount, setSequenceCount] = useState(5);
  const [touched, setTouched] = useState(false);
  const promptDialog = useRef<HTMLDialogElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const dialogTitleId = useId();
  useEffect(() => {
    const update = () =>
      setFullscreen(document.fullscreenElement === workspace.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  async function toggleFullscreen() {
    setFullscreenError("");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await workspace.current?.requestFullscreen();
    } catch {
      setFullscreenError(
        "Trình duyệt chưa mở được toàn màn hình. Bạn vẫn có thể chơi với khung rộng bên dưới.",
      );
    }
  }
  const [controller] = useState(() => createGameCreationController(api));
  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
  const promptId = useId();
  const helpId = useId();
  const errorId = useId();
  const selected = gameCreationOptions.find(
    (option) => option.type === gameType,
  )!;
  const busy = snapshot.status === "generating";
  const draft = snapshot.draft;
  const generatedGame = draft?.game;
  const [readyGame, setReadyGame] = useState<typeof generatedGame>();
  const previewReady = readyGame === generatedGame;
  const invalid =
    (gameType === "CLASSIFICATION"
      ? referenceAssets.loading || Boolean(referenceAssets.error) || Boolean(classificationPickIssue(classificationRows, referenceAssets.data?.animals ?? [], referenceAssets.data?.environments ?? []))
      : gameType === "QUANTITY_COMPARISON_CHANGE"
        ? comparisonAssets.loading || Boolean(comparisonAssets.error) || Boolean(comparisonPickIssue(comparisonRows, comparisonAssets.data))
        : gameType === "SHAPE_RECOGNITION"
          ? shapeAssets.loading || Boolean(shapeAssets.error) || Boolean(shapePickIssue(shapeRecognition, shapeAssets.data))
          : gameType === "MATCHING"
            ? "sourceAssetIds" in matching && (matchingAssets.loading || Boolean(matchingAssets.error) || Boolean(matchingPickIssue(matching, matchingAssets.data)))
            : gameType === "TIME_SEQUENCE"
              ? (timeSequenceDrafts.some((stage) => stage.mode === "DAILY_TIMELINE") && (timeSequenceAssets.loading || Boolean(timeSequenceAssets.error))) || Boolean(timeSequenceStagesIssue(timeSequenceDrafts, timeSequenceAssets.data))
              : gameType === "SPATIAL_POSITION"
          ? spatialAssets.loading || !spatialAssets.animals.length || Boolean(spatialAssets.error) || spatialQuestions.some((question) => !spatialAssets.animals.some((animal) => animal.id === question.animalAssetId))
          : gameType === "CLOCK_TIME"
            ? !clock
            : gameType === "NON_STANDARD_MEASUREMENT"
              ? measurementAssets.loading || !canGenerateMeasurement(measurement, measurementAssets.data)
              : (gameType !== "QUANTITY" && !prompt.trim()) || prompt.trim().length > MAX_GAME_PROMPT_LENGTH);
  useEffect(() => {
    controller.setGateway(api);
  }, [api, controller]);
  useEffect(() => () => controller.cancel(), [controller]);
  useEffect(() => {
    if (snapshot.error?.status === 401) onUnauthorized();
  }, [snapshot.error, onUnauthorized]);
  useEffect(() => {
    if (measurementAssets.status === 401) onUnauthorized();
  }, [measurementAssets.status, onUnauthorized]);
  useEffect(() => { if (spatialAssets.status === 401) onUnauthorized(); }, [spatialAssets.status, onUnauthorized]);
  useEffect(() => { if (referenceAssets.status === 401) onUnauthorized(); }, [referenceAssets.status, onUnauthorized]);
  useEffect(() => { if (comparisonAssets.status === 401) onUnauthorized(); }, [comparisonAssets.status, onUnauthorized]);
  useEffect(() => { if (shapeAssets.status === 401) onUnauthorized(); }, [shapeAssets.status, onUnauthorized]);
  useEffect(() => { if (matchingAssets.status === 401) onUnauthorized(); }, [matchingAssets.status, onUnauthorized]);
  useEffect(() => { if (timeSequenceAssets.status === 401) onUnauthorized(); }, [timeSequenceAssets.status, onUnauthorized]);
  const reader = useMemo(
    () =>
      generatedGame
        ? api.createPreviewReader(generatedGame, onUnauthorized)
        : null,
    [generatedGame, api, onUnauthorized],
  );
  const changed =
    draft &&
    (draft.source.gameType !== gameType ||
      (!(gameType === "TIME_SEQUENCE" && draft.source.timeSequence) && draft.source.prompt !== (gameType === "CLASSIFICATION" ? "Phân loại" : gameType === "QUANTITY_COMPARISON_CHANGE" ? "So sánh, thêm, bớt" : gameType === "SHAPE_RECOGNITION" ? "Nhận biết hình" : gameType === "MATCHING" ? matchingPrompt(matching) : gameType === "TIME_SEQUENCE" ? "Thứ tự thời gian" : gameType === "SPATIAL_POSITION" ? "Vị trí trong không gian" : gameType === "NON_STANDARD_MEASUREMENT" ? "Đo lường" : gameType === "CLOCK_TIME" ? "Xem giờ" : gameType === "QUANTITY" ? prompt.trim() || "Quantity baskets" : prompt.trim())) ||
      (gameType === "NON_STANDARD_MEASUREMENT" && JSON.stringify(draft.source.measurement) !== JSON.stringify(measurement)) ||
      (gameType === "QUANTITY" && JSON.stringify(draft.source.quantity) !== JSON.stringify(quantity)) ||
      (gameType === "CLOCK_TIME" && JSON.stringify(draft.source.clock) !== JSON.stringify(clock)) ||
      (gameType === "CLASSIFICATION" && JSON.stringify(draft.source.classification) !== JSON.stringify(classification)) ||
      (gameType === "QUANTITY_COMPARISON_CHANGE" && JSON.stringify(draft.source.comparisonChange) !== JSON.stringify(comparisonChange)) ||
      (gameType === "SHAPE_RECOGNITION" && JSON.stringify(draft.source.shapeRecognition) !== JSON.stringify(shapeRecognition)) ||
      (gameType === "MATCHING" && JSON.stringify(draft.source.matching) !== JSON.stringify(matching)) ||
      (gameType === "TIME_SEQUENCE" && JSON.stringify(draft.source.timeSequence) !== JSON.stringify(timeSequence)) ||
      (gameType === "SPATIAL_POSITION" && JSON.stringify(draft.source.spatialPosition) !== JSON.stringify(spatialPosition)));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!invalid)
      void controller
        .generate(
          gameType === "CLASSIFICATION"
            ? { gameType, prompt: "Phân loại", classification }
            : gameType === "QUANTITY_COMPARISON_CHANGE"
              ? { gameType, prompt: "So sánh, thêm, bớt", comparisonChange }
              : gameType === "SHAPE_RECOGNITION"
                ? { gameType, prompt: "Nhận biết hình", shapeRecognition }
                : gameType === "MATCHING"
                  ? { gameType, prompt: matchingPrompt(matching), matching }
                  : gameType === "TIME_SEQUENCE"
                    ? { gameType, prompt: "Thứ tự thời gian", timeSequence }
                    : gameType === "SPATIAL_POSITION"
                ? { gameType, prompt: "Vị trí trong không gian", spatialPosition }
                : gameType === "NON_STANDARD_MEASUREMENT"
                  ? { gameType, prompt: "Đo lường", measurement }
                  : gameType === "CLOCK_TIME"
                    ? { gameType, prompt: "Xem giờ", clock: clock! }
                    : gameType === "QUANTITY"
                      ? { gameType, prompt: prompt || "Quantity baskets", quantity }
                      : gameType === "PATTERN"
                        ? { gameType, prompt, pattern: { rules: patternRules, sequenceCount } }
                        : { gameType, prompt },
        )
        .then((success) => {
        if (success) promptDialog.current?.close();
        else if (controller.getSnapshot().error?.code === "MEASUREMENT_ASSET_NOT_ALLOWED") {
          setMeasurement((current) => ({ ...current, stageAssets: {} }));
          measurementAssets.reload();
        }
      });
  }
  function openPrompt(type?: GameType) {
    if (type) setGameType(type);
    promptDialog.current?.showModal();
  }
  return (
    <main className="creator-workspace text-ink" ref={workspace}>
      <div className="creator-page-inner">
        {!familyMode && (
          <>
            <Link href={libraryApi ? libraryHref : "/account"} className="mb-4 inline-flex min-h-9 items-center gap-2 rounded-lg text-sm font-semibold text-leaf hover:text-ink">
              <span aria-hidden="true">←</span>{libraryApi ? "Kho trò chơi" : "Tài khoản"}
            </Link>
            <header className="creator-toolbar">
              <div>
                <h1 className="font-display text-4xl font-extrabold leading-tight">
                  Tạo trò chơi
                </h1>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="lumi-button-sun"
                  onClick={() => openPrompt()}
                >
                  <span aria-hidden="true">✦</span>
                  {busy
                    ? "Xem tiến trình tạo"
                    : draft
                      ? "Chỉnh mô tả"
                      : "Bắt đầu tạo"}
                </button>
                <button
                  type="button"
                  className="asset-button-secondary"
                  aria-pressed={fullscreen}
                  onClick={() => void toggleFullscreen()}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" /></svg>
                  {fullscreen ? "Thu nhỏ màn hình" : "Toàn màn hình"}
                </button>
              </div>
            </header>
            <ol className="creator-steps" aria-label="Quy trình tạo trò chơi">
              {[
                ["Chọn loại & mô tả", "Kể ý tưởng của bạn"],
                ["Chơi thử & kiểm tra", "Trải nghiệm như bé"],
                ["Hoàn thiện học liệu", libraryApi ? "Chọn độ khó, duyệt và lưu" : "Chọn độ khó phù hợp"],
              ].map(([title], index) => {
                const active = index === (!draft ? 0 : !draft.difficulty ? 1 : 2);
                const done = !!draft && (index === 0 || (index === 1 && !!draft.difficulty));
                return <li key={title} className={`creator-step ${active ? "is-current" : ""} ${done ? "is-done" : ""}`} aria-current={active ? "step" : undefined}>
                  <span className="creator-step-number" aria-hidden="true">{done ? "✓" : index + 1}</span>
                  <div><p className="text-sm font-semibold">{title}</p></div>
                </li>;
              })}
            </ol>
          </>
        )}
        {fullscreenError && (
          <p role="status" className="text-sm text-ink-soft">
            {fullscreenError}
          </p>
        )}
        {snapshot.error && (
          <button
            type="button"
            className="asset-error mb-3 w-full text-left"
            onClick={() => promptDialog.current?.showModal()}
          >
            {snapshot.error.message} · Mở mô tả
          </button>
        )}
        <div className="creator-content">
          <dialog
            ref={promptDialog}
            className="creator-prompt-dialog"
            aria-labelledby={dialogTitleId}
          >
            <div className="creator-dialog-heading">
              <h2 id={dialogTitleId} className="font-display text-2xl font-bold">
                Thiết kế trò chơi
              </h2>
              <button
                type="button"
                className="asset-button-secondary"
                aria-label="Đóng mô tả"
                onClick={() => promptDialog.current?.close()}
              >
                ✕
              </button>
            </div>
            <section
              className="min-w-0 bg-paper p-5 sm:p-6"
              aria-label="Thiết kế trò chơi bằng mô tả"
            >
              <form onSubmit={submit} noValidate aria-busy={busy}>
                <fieldset disabled={busy} className="disabled:opacity-60">
                  <legend className="text-base font-semibold">
                    1. Chọn loại trò chơi
                  </legend>
                  <div className="creator-type-options">
                    {visibleOptions.map((option) => (
                      <label
                        key={option.type}
                        className={`creator-type-option ${gameType === option.type ? "is-selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name="gameType"
                          value={option.type}
                          checked={gameType === option.type}
                          onChange={() => setGameType(option.type)}
                          className="mt-1 h-4 w-4 accent-leaf"
                        />
                        <span className="creator-option-symbol"><GameSymbol type={option.type} /></span>
                        <span>
                          <span className="block text-sm font-semibold">
                            {option.label}
                          </span>
                          {!familyMode && (
                            <span className="mt-1 block text-xs leading-5 text-ink-soft">
                              {option.description}
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                  {gameType !== "QUANTITY" && gameType !== "NON_STANDARD_MEASUREMENT" && gameType !== "CLOCK_TIME" && gameType !== "SPATIAL_POSITION" && gameType !== "CLASSIFICATION" && gameType !== "QUANTITY_COMPARISON_CHANGE" && gameType !== "SHAPE_RECOGNITION" && gameType !== "MATCHING" && gameType !== "TIME_SEQUENCE" && <>
                  <label
                    htmlFor={promptId}
                    className="mt-6 block text-base font-semibold"
                  >
                    2. Mô tả trò chơi
                  </label>
                  <textarea
                    id={promptId}
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    onBlur={() => setTouched(true)}
                    rows={7}
                    maxLength={MAX_GAME_PROMPT_LENGTH}
                    placeholder={selected.example}
                    aria-invalid={touched && invalid}
                    aria-describedby={`${helpId}${touched && invalid ? ` ${errorId}` : ""}`}
                    className="asset-input mt-3 min-h-44 resize-y leading-6"
                  />
                  <div className="mt-2 flex justify-between gap-3 text-xs text-ink-soft">
                    <span id={helpId}>
                      Nêu rõ đối tượng, số lượng và cách chơi.
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {prompt.length}/{MAX_GAME_PROMPT_LENGTH}
                    </span>
                  </div>
                  {touched && invalid && (
                    <p id={errorId} className="mt-2 text-sm text-berry">
                      Vui lòng nhập mô tả từ 1 đến {MAX_GAME_PROMPT_LENGTH} ký
                      tự.
                    </p>
                  )}
                  <button
                    type="button"
                    className="asset-text-button mt-3 text-left"
                    onClick={() => {
                      setPrompt(selected.example);
                      setTouched(false);
                    }}
                  >
                    Dùng gợi ý cho {selected.label.toLowerCase()}
                  </button>
                  </>}
                  {gameType === "MATCHING" && <>
                    <MatchingKindPicker value={matching} onChange={setMatching} fixedAgeGroupId={familyMode ? defaultAgeGroupId : undefined} />
                    {"sourceAssetIds" in matching && <>
                      {matchingAssets.loading && <p role="status" className="mt-4">Đang tải danh sách học liệu có bóng…</p>}
                      {matchingAssets.error && <p role="alert" className="mt-4">{matchingAssets.error} <button type="button" className="asset-text-button" onClick={matchingAssets.reload}>Thử lại</button></p>}
                      <MatchingPickOptionsForm assets={matchingAssets.data} value={matching} onChange={setMatching} showErrors={touched} />
                    </>}
                  </>}
                  {gameType === "TIME_SEQUENCE" && <>
                    {timeSequenceAssets.loading && <p role="status" className="mt-4">Đang tải danh sách tranh hoạt động…</p>}
                    {timeSequenceAssets.error && <p role="alert" className="mt-4">{timeSequenceAssets.error} <button type="button" className="asset-text-button" onClick={timeSequenceAssets.reload}>Thử lại</button></p>}
                    <TimeSequenceOptionsForm
                      choices={timeSequenceAssets.data}
                      loadingChoices={timeSequenceAssets.loading}
                      value={timeSequenceDrafts}
                      onChange={setTimeSequenceDrafts}
                      onRefreshChoices={timeSequenceAssets.reload}
                      showErrors={touched}
                    />
                  </>}
                  {gameType === "CLASSIFICATION" && <>
                    {referenceAssets.loading && <p role="status" className="mt-4">Đang tải con vật và môi trường…</p>}
                    {referenceAssets.error && <p role="alert" className="mt-4">{referenceAssets.error} <button type="button" className="asset-text-button" onClick={referenceAssets.reload}>Thử lại</button></p>}
                    <ClassificationPickOptionsForm animals={referenceAssets.data?.animals ?? []} environments={referenceAssets.data?.environments ?? []} value={classificationRows} onChange={setClassificationRows} showErrors={touched} />
                  </>}
                  {gameType === "SPATIAL_POSITION" && <>
                    {spatialAssets.loading && <p role="status">Đang tải học liệu…</p>}
                    {!spatialAssets.loading && (spatialAssets.error || !spatialAssets.animals.length) && (
                      <p role="alert">{spatialAssets.error || "Chưa có ảnh con vật cho trò chơi này."} <button type="button" className="asset-text-button" onClick={spatialAssets.reload}>Thử lại</button></p>
                    )}
                    <SpatialPositionOptions animals={spatialAssets.animals} value={spatialQuestions} onChange={setSpatialQuestions} />
                  </>}
                  {gameType === "COUNTING" && (
                    <button
                      type="button"
                      className="asset-text-button mt-2 block text-left"
                      onClick={() => {
                        setPrompt(
                          "Cho 2 quả xoài, 3 quả dâu tây, 4 quả mít. Tạo trò chơi chỉ đếm số lượng quả mít. Cho 4 đáp án tùy chọn.",
                        );
                        setTouched(false);
                      }}
                    >
                      Gợi ý: chỉ đếm một loại học liệu
                    </button>
                  )}
                  {gameType === "COUNTING" && (
                    <button
                      type="button"
                      className="asset-text-button mt-2 block text-left"
                      onClick={() => {
                        setPrompt(
                          "Hiển thị 5 quả bóng gồm 3 quả bóng đỏ và 2 quả bóng xanh dương. Chỉ đếm số bóng đỏ và cho trẻ chọn đáp án đúng từ 3 lựa chọn.",
                        );
                        setTouched(false);
                      }}
                    >
                      Gợi ý: chỉ đếm bóng đỏ giữa các màu
                    </button>
                  )}
                  {gameType === "CLOCK_TIME" && <ClockOptionsForm value={clockTimes} onChange={setClockTimes} showErrors={touched} />}
                  {gameType === "QUANTITY_COMPARISON_CHANGE" && <>
                    {comparisonAssets.loading && <p role="status" className="mt-4">Đang tải danh sách học liệu…</p>}
                    {comparisonAssets.error && <p role="alert" className="mt-4">{comparisonAssets.error} <button type="button" className="asset-text-button" onClick={comparisonAssets.reload}>Thử lại</button></p>}
                    <ComparisonChangeOptionsForm assets={comparisonAssets.data} value={comparisonRows} onChange={setComparisonRows} showErrors={touched} />
                  </>}
                  {gameType === "SHAPE_RECOGNITION" && <>
                    {shapeAssets.loading && <p role="status" className="mt-4">Đang tải danh sách đồ vật…</p>}
                    {shapeAssets.error && <p role="alert" className="mt-4">{shapeAssets.error} <button type="button" className="asset-text-button" onClick={shapeAssets.reload}>Thử lại</button></p>}
                    <ShapePickOptionsForm assets={shapeAssets.data} value={shapeRecognition} onChange={setShapeRecognition} showErrors={touched} />
                  </>}
                  {gameType === "NON_STANDARD_MEASUREMENT" && <MeasurementOptionsForm value={measurement} onChange={setMeasurement} choices={measurementAssets.data} loading={measurementAssets.loading} error={measurementAssets.error} onRetry={measurementAssets.reload} />}
                  {gameType === "QUANTITY" && <QuantityOptionsForm value={quantity} onChange={setQuantity}/>}
                  {gameType === "PATTERN" && (
                    <PatternOptions
                      rules={patternRules}
                      onRulesChange={setPatternRules}
                      sequenceCount={sequenceCount}
                      onSequenceCountChange={setSequenceCount}
                    />
                  )}
                </fieldset>
                {snapshot.error && (
                  <div role="alert" className="asset-error mt-5">
                    <p>{snapshot.error.message}</p>
                    {draft && (
                      <p className="mt-2 font-medium">
                        Bản xem thử trước vẫn được giữ nguyên.
                      </p>
                    )}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy || invalid}
                  className="lumi-button-sun mt-5 w-full"
                >
                  {busy
                    ? "Đang tạo…"
                    : draft
                      ? "Tạo lại trò chơi"
                      : "Tạo trò chơi"}
                </button>
                {busy && (
                  <p
                    role="status"
                    className="mt-3 text-sm leading-6 text-leaf"
                  >
                    Đang chuẩn bị nội dung…
                  </p>
                )}
              </form>
            </section>
          </dialog>
          <section className="min-w-0 space-y-4" aria-label="Khu vực Preview">
            {draft && <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-display text-2xl font-bold">Bản chơi thử</h2></div>
              <div className="flex flex-wrap items-center gap-2">
                {familyMode && (
                  <button type="button" className="asset-button-secondary text-xs" onClick={() => openPrompt()}>
                    Chỉnh sửa
                  </button>
                )}
                {familyMode && onCancel && (
                  <button type="button" className="asset-button-secondary text-xs" onClick={onCancel}>
                    Hủy
                  </button>
                )}
                <span className="rounded-lg border border-line bg-paper px-3 py-2 text-xs font-semibold text-leaf">{gameCreationOptions.find((option) => option.type === draft.game.gameContent.gameType)?.label}</span>
              </div>
            </div>}
            {draft && reader ? (
              <>
                {draft.game.gameType === "TIME_SEQUENCE" && <TimeSequenceWarnings generation={draft.game.generation} />}
                {draft.game.gameType === "SHAPE_RECOGNITION" && <ShapeGenerationWarnings generation={draft.game.generation} />}
                <GamePreview
                  key={draft.revision}
                  onReadyChange={(ready) => setReadyGame(ready ? generatedGame : undefined)}
                  content={draft.game.gameContent}
                  assetReader={reader}
                  backHref={libraryApi ? libraryHref : "/account"}
                  backLabel={libraryApi ? "Kho trò chơi" : "Tài khoản"}
                  controlsPosition="after"
                />
                {!familyMode && (
                  <div className="rounded-xl border border-sun-edge/30 bg-sun-soft px-4 py-3 text-sm leading-6 text-[#805b13]">
                    {draft.game.gameType === "SPATIAL_POSITION" ? "Trò vị trí được tạo từ học liệu và cấu hình bạn chọn. Hãy kiểm tra trước khi lưu." : draft.game.gameType === "NON_STANDARD_MEASUREMENT" ? "Trò đo lường được tạo từ học liệu có sẵn. Hãy kiểm tra hình ảnh, hướng dẫn và đáp án trước khi sử dụng với trẻ." : draft.game.gameType === "MATCHING" ? "Trò ghép cặp được tạo từ lựa chọn của bạn. Hãy chơi thử trước khi lưu." : "Đây là nội dung do AI tạo. Hãy kiểm tra hình ảnh, hướng dẫn và đáp án trước khi sử dụng với trẻ."}
                  </div>
                )}
                {draft.game.gameContent.gameType === "TIME_SEQUENCE" && <TimeSequenceEditor content={draft.game.gameContent} api={api} busy={busy} onGenerate={controller.generate} onUnauthorized={onUnauthorized} />}
                <fieldset
                  disabled={busy || fixedDifficulty(draft.game.gameContent) !== null}
                  className="rounded-2xl border border-line bg-paper p-4 sm:p-5"
                >
                  <legend className="px-2 font-display text-xl font-bold text-ink">
                    {fixedDifficulty(draft.game.gameContent) ? "Độ khó đã chọn" : "Chọn độ khó phù hợp với bé"}
                  </legend>
                  {fixedDifficulty(draft.game.gameContent) && (
                    <p className="mb-3 text-sm text-ink-soft">Trò được dựng theo độ khó này. Muốn đổi, hãy chọn độ khó khác rồi tạo lại.</p>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["EASY", "Dễ"],
                        ["MEDIUM", "Trung bình"],
                        ["HARD", "Khó"],
                      ] satisfies [GameDifficulty, string][]
                    ).map(([value, label]) => (
                      <label
                        key={value}
                        className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-2 py-3 text-sm font-medium ${draft.difficulty === value ? "border-leaf bg-leaf-soft text-leaf" : "border-line text-ink-soft"}`}
                      >
                        <input
                          type="radio"
                          name={`${promptId}-difficulty`}
                          value={value}
                          checked={draft.difficulty === value}
                          onChange={() => controller.setDifficulty(value)}
                          className="accent-leaf"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {libraryApi && !previewReady && <p role="status">Cần tải đủ hình ảnh xem thử trước khi duyệt và lưu trò chơi.</p>}
                {libraryApi && (
                  <SaveGamePanel
                    key={`save-${draft.revision}`}
                    api={libraryApi}
                    game={draft.game}
                    difficulty={draft.difficulty}
                    libraryHref={libraryHref}
                    disabled={busy || !previewReady}
                    scope={familyMode ? "FAMILY" : "LIBRARY"}
                    defaultAgeGroupId={matchingColorAgeGroupId(draft.game.gameContent) ?? defaultAgeGroupId}
                    onSaved={onSaved}
                  />
                )}
                {draft.game.gameContent.gameType === "CLASSIFICATION" && (
                  <details className="rounded-xl border border-line bg-paper p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-ink">
                      Duyệt các nhóm được chấp nhận
                    </summary>
                    <p className="mt-3 text-xs leading-5 text-ink-soft">
                      Mỗi hình chỉ cần xếp một lần vào bất kỳ nhóm nào được chấp
                      nhận. Nhiều nhóm có thể cùng đúng; không bắt buộc mỗi nhóm
                      nhận một hình. Giáo viên cần xem lại metadata và đáp án
                      trước khi dùng với trẻ.
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-ink">
                      {draft.game.gameContent.items.map((item) => (
                        <li key={item.id}>
                          <strong>{item.label ?? item.id}</strong>:{" "}
                          {getClassificationCorrectGroupIds(item)
                            .map((id) =>
                              draft.game.gameContent.gameType ===
                              "CLASSIFICATION"
                                ? (draft.game.gameContent.groups.find(
                                    (group) => group.id === id,
                                  )?.label ?? id)
                                : id,
                            )
                            .join(" hoặc ")}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {draft.game.generation.warnings.includes(
                  "METADATA_ANSWERS_NORMALIZED",
                ) && (
                  <p className="text-sm leading-6 text-ink-soft">
                    Các nhóm đúng đã được bổ sung từ metadata học liệu. Bạn vẫn
                    cần duyệt hình ảnh, hướng dẫn và đáp án trước khi dùng với
                    trẻ.
                  </p>
                )}
                {draft.game.generation.warnings.includes(
                  "GROUP_IMAGES_NORMALIZED",
                ) && (
                  <p className="text-sm leading-6 text-ink-soft">
                    Hình minh họa nhóm đã được đối chiếu lại với học liệu. Nhóm
                    không có ảnh phù hợp sẽ hiển thị bằng tên. Bạn vẫn cần duyệt
                    nội dung trước khi dùng với trẻ.
                  </p>
                )}
                {draft.game.generation.warnings.some(
                  (warning) =>
                    ![
                      "ADULT_REVIEW_REQUIRED",
                      "FREE_TEXT_CONSTRAINTS_REQUIRE_REVIEW",
                      "METADATA_ANSWERS_NORMALIZED",
                      "GROUP_IMAGES_NORMALIZED",
                      "TIME_SEQUENCE_ACTIVITIES_UNAVAILABLE", "TIME_SEQUENCE_ACTIVITIES_COMPLETED", "TIME_SEQUENCE_CARD_COUNT_ADJUSTED",
                    ].includes(warning),
                ) && (
                  <p className="text-sm leading-6 text-ink-soft">
                    Một số đặc điểm học liệu chưa đủ thông tin để kiểm chứng tự
                    động. Bạn cần xem lại các cặp ghép hoặc nhóm phân loại.
                  </p>
                )}
                {changed && (
                  <p
                    role="status"
                    className="rounded-xl border border-leaf/20 bg-leaf-soft px-4 py-3 text-sm text-ink"
                  >
                    Bạn đã đổi yêu cầu. Bản xem thử phía trên vẫn là kết quả
                    trước; nhấn Tạo lại để cập nhật.
                  </p>
                )}
              </>
            ) : (
              <div className="creator-start">
                <div className="creator-welcome">
                  <div className="creator-welcome-copy">
                    <span className="creator-ai-label"><span aria-hidden="true">✦</span> Trợ lý sáng tạo của giáo viên</span>
                    <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{busy ? "Ý tưởng đang thành trò chơi…" : <>Bạn có ý tưởng.<br />LumiKids giúp bạn tạo trò chơi.</>}</h2>
                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      <button type="button" className="asset-button-primary" onClick={() => openPrompt()}>{busy ? "Xem tiến trình tạo" : "Viết ý tưởng của bạn"}<span aria-hidden="true">→</span></button>
                      {familyMode && onCancel && (
                        <button type="button" className="asset-button-secondary" onClick={onCancel}>Hủy</button>
                      )}
                    </div>
                    {busy && <p role="status" className="mt-4 text-sm font-semibold text-leaf">Đang chuẩn bị nội dung trò chơi…</p>}
                  </div>
                  <CreatorIllustration />
                </div>
                <div className="creator-start-options">
                  <div className="mb-4"><h3 className="font-display text-xl font-bold">Hôm nay bé sẽ khám phá điều gì?</h3></div>
                  <div className="creator-starter-grid">
                    {visibleOptions.map((option) => <button key={option.type} type="button" disabled={busy} onClick={() => openPrompt(option.type)} className="creator-starter-card" data-type={option.type}>
                      <span className="creator-starter-icon"><GameSymbol type={option.type} /></span>
                      <span className="min-w-0">
                        <span className="block font-display text-xl font-bold">{option.label}</span>
                        {!familyMode && <span className="mt-1 block text-xs leading-5 text-ink-soft">{option.description}</span>}
                      </span>
                      <span className="creator-starter-arrow" aria-hidden="true">↗</span>
                    </button>)}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
