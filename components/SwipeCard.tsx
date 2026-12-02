"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A swipeable card. Touch drag left/right, or ArrowLeft (pass) / ArrowRight
 * (send) / E (edit) on desktop. On commit it animates off-screen, then fires
 * onPass / onSend. There is no undo: the parent queues the send the moment
 * onSend fires. Keys are ignored while typing in a field.
 */
export function SwipeCard({
  children,
  onPass,
  onSend,
  onEdit,
  disabledSend,
}: {
  children: ReactNode;
  onPass: () => void;
  onSend: () => void;
  onEdit?: () => void;
  disabledSend?: boolean;
}) {
  const [dx, setDx] = useState(0);
  const [flying, setFlying] = useState<null | "left" | "right">(null);
  const startX = useRef<number | null>(null);

  function commit(dir: "left" | "right") {
    if (flying) return;
    if (dir === "right" && disabledSend) return;
    setFlying(dir);
    window.setTimeout(() => {
      setFlying(null);
      setDx(0);
      if (dir === "left") onPass();
      else onSend();
    }, 300);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowLeft") commit("left");
      else if (e.key === "ArrowRight") commit("right");
      else if (e.key.toLowerCase() === "e" && onEdit) onEdit();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flying, disabledSend, onEdit]);

  const rot = dx / 18;
  const cls = flying === "left" ? "fly-left" : flying === "right" ? "fly-right" : "";

  return (
    <div className="relative select-none">
      <div
        className={`touch-pan-y ${cls}`}
        style={!flying ? { transform: `translateX(${dx}px) rotate(${rot}deg)`, transition: startX.current === null ? "transform 0.2s ease" : "none" } : undefined}
        onTouchStart={(e) => (startX.current = e.touches[0].clientX)}
        onTouchMove={(e) => {
          if (startX.current === null) return;
          setDx(e.touches[0].clientX - startX.current);
        }}
        onTouchEnd={() => {
          if (dx < -110) commit("left");
          else if (dx > 110 && !disabledSend) commit("right");
          setDx(0);
          startX.current = null;
        }}
      >
        {children}
      </div>
    </div>
  );
}
