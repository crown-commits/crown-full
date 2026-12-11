"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import TearTicket from "@/components/events/tear-ticket/TearTicket";
import styles from "./page.module.css";

const STUB_HEIGHT = 64;
const STUB_BUTTON = ".tear-ticket__piece--stub";

export default function BookingTicket({ label, children }: { label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLButtonElement>(null);
  const keyboardFocus = useRef<"restore" | "stub" | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [torn, setTorn] = useState(false);
  const enhanced = size !== null;

  useLayoutEffect(() => {
    const container = root.current;
    const body = content.current;
    if (!container || !body) return;
    const measure = () => {
      const width = container.clientWidth;
      const height = body.offsetHeight + STUB_HEIGHT;
      if (!width || height <= STUB_HEIGHT) return;
      setSize((current) => current?.width === width && current.height === height ? current : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(body);
    return () => observer.disconnect();
  }, [enhanced]);

  useLayoutEffect(() => {
    if (torn && keyboardFocus.current === "restore") {
      restore.current?.focus({ preventScroll: true });
      keyboardFocus.current = null;
    } else if (!torn && keyboardFocus.current === "stub") {
      root.current?.querySelector<HTMLElement>(STUB_BUTTON)?.focus({ preventScroll: true });
      keyboardFocus.current = null;
    }
  }, [torn]);

  const body = <div ref={content} className={styles.ticketBody}>{children}</div>;

  return (
    <div
      ref={root}
      className={styles.ticketShell}
      onKeyDownCapture={(event) => {
        if ((event.key === "Enter" || event.key === " ") && event.target instanceof Element && event.target.matches(STUB_BUTTON)) {
          keyboardFocus.current = "restore";
        }
      }}
    >
      {size ? (
        <TearTicket
          className={styles.ticketShape}
          orientation="vertical"
          width={size.width}
          height={size.height}
          stubSize={STUB_HEIGHT}
          radius={14}
          holes={16}
          holeSize={5}
          tearAngle={20}
          stretch={23}
          resistance={0.35}
          rotate={0}
          tiltMax={3}
          parallax={0}
          background="#28171d"
          color="#fff0de"
          borderColor="#b58b65"
          stubBackground="#ebbd88"
          recenter={false}
          torn={torn}
          onTear={() => setTorn(true)}
          ariaLabel={`Tear off keepsake for ${label}`}
          tornAnnouncement="Keepsake detached."
          stub={
            <span className={styles.keepsake}>
              <span><span aria-hidden="true">◇</span> Keepsake</span>
              <span>Drag to tear <span aria-hidden="true">↓</span></span>
            </span>
          }
        >
          {body}
        </TearTicket>
      ) : <div className={styles.ticketStatic}>{body}</div>}
      {torn && (
        <button className={styles.restoreStub} ref={restore} type="button" onClick={() => {
          keyboardFocus.current = "stub";
          setTorn(false);
        }}>
          Restore keepsake
        </button>
      )}
    </div>
  );
}
