"use client";

import { useSyncExternalStore } from "react";
import HoloMosaic from "./holo-mosaic/HoloMosaic";
import styles from "./EventMosaic.module.css";

const motionPreference = "(prefers-reduced-motion: reduce)";

function subscribe(callback: () => void) {
  const query = window.matchMedia(motionPreference);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export default function EventMosaic() {
  const reduceMotion = useSyncExternalStore(subscribe, () => window.matchMedia(motionPreference).matches, () => true);

  return (
    <div className={styles.mosaic} aria-hidden="true">
      {!reduceMotion && (
        <HoloMosaic
          className={styles.surface}
          color="#241017"
          metalColor="#f6c58e"
          spectrum="warm"
          tileSize={0.59}
          gap={0.11}
          rotation={-7}
          intensity={1.2}
          saturation={0.32}
          glitter={0.55}
          speed={0.35}
          intro={false}
          dpr={1}
        />
      )}
    </div>
  );
}
