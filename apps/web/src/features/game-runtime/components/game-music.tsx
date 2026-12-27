"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { GameContent } from "@lumikids/shared";
import { duckMusic } from "../model/music-volume";

const tracks: Record<GameContent["gameType"], string> = {
  CLASSIFICATION: "/audio/game/classification.mp3",
  MATCHING: "/audio/game/matching.mp3",
  COUNTING: "/audio/game/counting.mp3",
  // No dedicated track yet: the calm matching loop suits sequence play.
  QUANTITY_COMPARISON_CHANGE: "/audio/game/matching.mp3",
  QUANTITY: "/audio/game/matching.mp3",
  PATTERN: "/audio/game/matching.mp3",
  NON_STANDARD_MEASUREMENT: "/audio/game/matching.mp3",
  SHAPE_RECOGNITION: "/audio/game/matching.mp3",
  SPATIAL_POSITION: "/audio/game/matching.mp3",
  CLOCK_TIME: "/audio/game/matching.mp3",
  TIME_SEQUENCE: "/audio/game/matching.mp3",
};

/** Child play only: quiet looping music, unlocked by an interaction when autoplay is blocked. */
export function GameMusic({ gameType, paused, target, ducked = false }: {
  gameType: GameContent["gameType"];
  paused: boolean;
  ducked?: boolean;
  target: RefObject<HTMLElement | null>;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [enabled, setEnabled] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = tracks[gameType];

  useEffect(() => {
    if (audio.current) audio.current.volume = 0.22;
  }, []);
  useEffect(() => {
    if (ducked && audio.current) return duckMusic(audio.current);
  }, [ducked]);

  useEffect(() => {
    const player = audio.current;
    return () => { player?.pause(); };
  }, [src]);

  useEffect(() => {
    const player = audio.current;
    const board = target.current;
    if (!player) return;
    function resume() {
      if (player && enabled && !paused && !failed && !document.hidden)
        void player.play().catch(() => { /* A later gesture can unlock browser autoplay. */ });
    }
    function visibility() {
      if (document.hidden) player?.pause();
      else resume();
    }
    function leave() { player?.pause(); }
    function interact(event: Event) {
      // Let the music button handle its own gesture, including keyboard activation.
      if (event.target instanceof Element && event.target.closest("[data-game-music-toggle]")) return;
      resume();
    }
    if (!enabled || paused || failed || document.hidden) player.pause();
    else resume();
    board?.addEventListener("pointerdown", interact);
    board?.addEventListener("keydown", interact);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", visibility);
    return () => {
      board?.removeEventListener("pointerdown", interact);
      board?.removeEventListener("keydown", interact);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", visibility);
    };
  }, [enabled, paused, failed, src, target]);

  function toggle() {
    const player = audio.current;
    if (!player || paused || failed) return;
    if (playing) {
      setEnabled(false);
      player.pause();
    } else {
      setEnabled(true);
      // Keep play() directly in the click handler for Safari/iOS gesture requirements.
      void player.play().catch(() => {});
    }
  }

  const label = failed ? "Chưa tải được nhạc nền" : playing ? "Tắt nhạc nền" : "Bật nhạc nền";
  return (
    <>
      <audio ref={audio} src={src} loop preload="none" hidden onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)} />
      <button type="button" className="asset-button-secondary" data-game-music-toggle aria-label={label} title={label} aria-pressed={playing} disabled={paused || failed} onClick={toggle}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 17V5l11-2v12M9 9l11-2" />
          <ellipse cx="6" cy="17" rx="3" ry="2.5" />
          <ellipse cx="17" cy="15" rx="3" ry="2.5" />
          {!playing && <path d="M3 3 21 21" />}
        </svg>
        <span className="sr-only">{label}</span>
      </button>
    </>
  );
}
