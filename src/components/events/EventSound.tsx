"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./EventSound.module.css";

const preferenceKey = "crown-palace:event-music-muted";

export default function EventSound() {
  const control = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const shouldPlay = useRef(true);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  const play = useCallback(async () => {
    const audio = player.current;
    if (!audio) return;
    audio.volume = 0.35;
    try {
      await audio.play();
    } catch (error) {
      if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "AbortError")) return;
      if (player.current === audio) setFailed(true);
    }
  }, []);

  useEffect(() => {
    const audio = player.current;
    if (!audio) return;
    try {
      shouldPlay.current = sessionStorage.getItem(preferenceKey) !== "true";
    } catch {
      // Unavailable storage leaves the current preference in memory.
    }

    const retryOnInteraction = (event: Event) => {
      if (!event.isTrusted || !shouldPlay.current || !audio.paused) return;
      if (event.target instanceof Node && control.current?.contains(event.target)) return;
      void play();
    };

    document.addEventListener("click", retryOnInteraction, true);
    document.addEventListener("keydown", retryOnInteraction, true);
    if (shouldPlay.current) void play();

    return () => {
      document.removeEventListener("click", retryOnInteraction, true);
      document.removeEventListener("keydown", retryOnInteraction, true);
      audio.pause();
    };
  }, [play]);

  function toggle() {
    const audio = player.current;
    if (!audio) return;
    shouldPlay.current = audio.paused;
    try {
      sessionStorage.setItem(preferenceKey, String(!shouldPlay.current));
    } catch {
      // The preference still applies until this control unmounts.
    }
    if (shouldPlay.current) void play();
    else audio.pause();
  }

  return (
    <div ref={control} className={styles.control}>
      <audio
        ref={player}
        src="/audio/crown-after-dark.wav"
        preload="none"
        loop
        onPlaying={() => {
          setFailed(false);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onError={() => setFailed(true)}
      />
      <button type="button" onClick={toggle} aria-label="Background music" aria-pressed={playing}>
        <span className={styles.wave} aria-hidden="true"><i /><i /><i /><i /><i /></span>
        {playing ? "Music on" : "Play music"}
      </button>
      {failed && <span className={styles.status} role="status">Music could not play.</span>}
    </div>
  );
}
