"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import type { LocalizedText } from "@/lib/wedding-defaults";

import { useText } from "./lang";

interface MusicApi {
  /** Start from a user gesture (seal tap / skip). Does nothing if the guest muted it before. */
  start: () => void;
}

const MusicContext = createContext<MusicApi>({ start: () => {} });
export const useMusic = () => useContext(MusicContext);

const FADE_MS = 2000;
const mutedKey = (weddingId: string) => `inv-muted:${weddingId}`;

function readMuted(weddingId: string): boolean {
  try {
    return localStorage.getItem(mutedKey(weddingId)) === "1";
  } catch {
    return false;
  }
}

function writeMuted(weddingId: string, muted: boolean) {
  try {
    if (muted) localStorage.setItem(mutedKey(weddingId), "1");
    else localStorage.removeItem(mutedKey(weddingId));
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}

/**
 * Background music (Section 7.2). Browsers block sound until the guest interacts, so the music
 * starts on the seal tap, fades in, loops, pauses while the page is hidden, and remembers a
 * mute per wedding. Only metadata is loaded before the tap.
 */
export function MusicProvider({
  weddingId,
  music,
  labels,
  children,
}: {
  weddingId: string;
  music: { url: string; startSec: number; volume: number } | null;
  labels: { play: LocalizedText; pause: LocalizedText };
  children: ReactNode;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const resumeOnShow = useRef(false);
  const fadeFrame = useRef(0);

  const target = music ? Math.min(1, Math.max(0, music.volume)) : 0;

  const play = useCallback(
    (fade: boolean) => {
      const audio = audioRef.current;
      if (!audio) return;
      cancelAnimationFrame(fadeFrame.current);
      audio.volume = fade ? 0 : target;
      audio.play().then(
        () => {
          setPlaying(true);
          if (!fade) return;
          const begin = performance.now();
          const step = (now: number) => {
            // A frame's timestamp can be slightly before `begin`: keep t within 0…1.
            const t = Math.min(1, Math.max(0, (now - begin) / FADE_MS));
            audio.volume = target * t; // iOS ignores volume; it simply plays at full level
            if (t < 1) fadeFrame.current = requestAnimationFrame(step);
          };
          fadeFrame.current = requestAnimationFrame(step);
        },
        () => setPlaying(false),
      );
    },
    [target],
  );

  const start = useCallback(() => {
    if (!music || started) return;
    setStarted(true);
    if (readMuted(weddingId)) return;
    play(true);
  }, [music, started, weddingId, play]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setStarted(true);
    if (playing) {
      audio.pause();
      setPlaying(false);
      writeMuted(weddingId, true);
    } else {
      writeMuted(weddingId, false);
      play(false);
    }
  };

  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.hidden && !audio.paused) {
        resumeOnShow.current = true;
        audio.pause();
      } else if (!document.hidden && resumeOnShow.current) {
        resumeOnShow.current = false;
        audio.play().catch(() => setPlaying(false));
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => () => cancelAnimationFrame(fadeFrame.current), []);

  const playLabel = useText(labels.play);
  const pauseLabel = useText(labels.pause);

  return (
    <MusicContext value={{ start }}>
      {children}
      {music ? (
        <>
          {/* The media fragment starts playback at the chosen second. */}
          <audio
            ref={audioRef}
            src={`${music.url}#t=${music.startSec}`}
            preload="metadata"
            loop
            onPause={() => {
              if (!document.hidden) setPlaying(false);
            }}
          />
          {started ? (
            <button
              type="button"
              className="inv-music"
              data-playing={playing}
              aria-pressed={playing}
              aria-label={playing ? pauseLabel : playLabel}
              onClick={toggle}
            >
              <span className="inv-music-disc" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 18V5.5l10-2V16" />
                  <circle cx="6.5" cy="18" r="2.5" fill="currentColor" />
                  <circle cx="16.5" cy="16" r="2.5" fill="currentColor" />
                </svg>
              </span>
              {playing ? null : <span className="inv-music-off" aria-hidden="true" />}
            </button>
          ) : null}
        </>
      ) : null}
    </MusicContext>
  );
}
