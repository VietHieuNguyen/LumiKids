import { SpatialPositionGame } from "./components/spatial-position-game";
import type { ReactNode } from "react";
import type { GameType } from "@lumikids/shared";
import type { GameRendererProps } from "./components/types";
import { CountingGame } from "./components/counting-game";
import { MatchingGame } from "./components/matching-game";
import { ClassificationGame } from "./components/classification-game";
import { ComparisonChangeGame } from "./components/comparison-change-game";
import { QuantityGame } from "./components/quantity-game";
import { PatternGame } from "./components/pattern-game";
import { MeasurementGame } from "./components/measurement-game";
import { ShapeRecognitionGame } from "./components/shape-recognition-game";
import { TimeSequenceGame } from "./components/time-sequence-game";
import { ClockTimeGame } from "./components/clock-time-game";

// A small exhaustive registry; each renderer receives its own narrowed content/state.
export const gameRegistry = {
  SPATIAL_POSITION: { label: "Vị trí trong không gian", render: ({ content, state, ...props }: GameRendererProps) => {
    if (content.gameType !== "SPATIAL_POSITION" || state.gameType !== "SPATIAL_POSITION") throw new Error("Invalid spatial state");
    return <SpatialPositionGame {...props} content={content} state={state} />;
  } },
 QUANTITY_COMPARISON_CHANGE: {label:"So sánh · Thêm · Bớt",render:({content,state,...props}:GameRendererProps)=>{if(content.gameType!=="QUANTITY_COMPARISON_CHANGE"||state.gameType!=="QUANTITY_COMPARISON_CHANGE") throw new Error("Invalid comparison game state");return <ComparisonChangeGame content={content} state={state} {...props}/>;}},
  QUANTITY: { label: "Tách / Gộp số lượng", render: ({content,state,...props}:GameRendererProps) => { if(content.gameType!=="QUANTITY"||state.gameType!=="QUANTITY") throw new Error("Invalid quantity state"); return <QuantityGame {...props} content={content} state={state}/>; } },
  COUNTING: {
    label: "Đếm số lượng",
    render: ({ content, state, ...props }: GameRendererProps) => {
      if (content.gameType !== "COUNTING" || state.gameType !== "COUNTING")
        throw new Error("Counting renderer received incompatible state.");
      return <CountingGame {...props} content={content} state={state} />;
    },
  },
  MATCHING: {
    label: "Ghép cặp",
    render: ({ content, state, ...props }: GameRendererProps) => {
      if (content.gameType !== "MATCHING" || state.gameType !== "MATCHING")
        throw new Error("Matching renderer received incompatible state.");
      return <MatchingGame {...props} content={content} state={state} />;
    },
  },
  CLASSIFICATION: {
    label: "Phân loại",
    render: ({ content, state, ...props }: GameRendererProps) => {
      if (
        content.gameType !== "CLASSIFICATION" ||
        state.gameType !== "CLASSIFICATION"
      )
        throw new Error("Classification renderer received incompatible state.");
      return <ClassificationGame {...props} content={content} state={state} />;
    },
  },
  PATTERN: {
    label: "Sắp xếp theo quy tắc",
    render: ({ content, state, ...props }: GameRendererProps) => {
      if (content.gameType !== "PATTERN" || state.gameType !== "PATTERN")
        throw new Error("Pattern renderer received incompatible state.");
      return <PatternGame {...props} content={content} state={state} />;
    },
  },
  NON_STANDARD_MEASUREMENT: {
    label: "Đo lường",
    render: ({ content, state, ...props }: GameRendererProps) => {
      if (content.gameType !== "NON_STANDARD_MEASUREMENT" || state.gameType !== "NON_STANDARD_MEASUREMENT")
        throw new Error("Measurement renderer received incompatible state.");
      return <MeasurementGame {...props} content={content} state={state} />;
    },
  },
  SHAPE_RECOGNITION: {
    label: "Nhận biết hình",
    render: ({ content, state, ...props }: GameRendererProps) => {
      if (content.gameType !== "SHAPE_RECOGNITION" || state.gameType !== "SHAPE_RECOGNITION")
        throw new Error("Shape recognition renderer received incompatible state.");
      return <ShapeRecognitionGame {...props} content={content} state={state} />;
    },
  },
  CLOCK_TIME: {
    label: "Xem giờ",
    render: ({ content, state, ...props }: GameRendererProps) => {
      if (content.gameType !== "CLOCK_TIME" || state.gameType !== "CLOCK_TIME")
        throw new Error("Clock renderer received incompatible state.");
      return <ClockTimeGame {...props} content={content} state={state} />;
    },
  },
  // Chỉ số 48: one ordered flow for week trains and three-day diaries.
  TIME_SEQUENCE: {
    label: "Thứ tự thời gian",
    render: ({ content, state, ...props }: GameRendererProps) => {
      if (content.gameType !== "TIME_SEQUENCE" || state.gameType !== "TIME_SEQUENCE")
        throw new Error("Time sequence renderer received incompatible state.");
      return <TimeSequenceGame {...props} content={content} state={state} />;
    },
  },
} satisfies Record<
  GameType,
  { label: string; render: (props: GameRendererProps) => ReactNode }
>;
