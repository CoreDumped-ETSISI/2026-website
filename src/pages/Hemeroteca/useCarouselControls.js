import { useCallback, useEffect, useRef } from "react";

const WHEEL_THRESHOLD = 35;
const WHEEL_COOLDOWN_MS = 260;
const WHEEL_IDLE_RESET_MS = 140;

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  return false;
}

/**
 * Habilita deslizamiento horizontal con touchpad (eventos wheel con deltaX
 * o Shift+wheel) y navegación con teclas ArrowLeft / ArrowRight en un carrusel Embla.
 */
export function useCarouselControls({
  embla,
  count = 0,
  stageRef,
  listenGlobalKeys = false,
}) {
  const accumRef = useRef(0);
  const lastStepAtRef = useRef(0);
  const idleTimerRef = useRef(null);

  useEffect(() => {
    const node = stageRef?.current;
    if (!node || !embla || count <= 1) return undefined;

    const onWheel = (event) => {
      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);

      const isHorizontal =
        absX > absY ? true : event.shiftKey && absY > 0;

      if (!isHorizontal) return;

      const delta = absX > absY ? event.deltaX : event.deltaY;
      if (Math.abs(delta) < 2) return;

      event.preventDefault();
      event.stopPropagation();

      const now = Date.now();
      if (now - lastStepAtRef.current < WHEEL_COOLDOWN_MS) {
        return;
      }

      accumRef.current += delta;

      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        accumRef.current = 0;
      }, WHEEL_IDLE_RESET_MS);

      if (accumRef.current >= WHEEL_THRESHOLD) {
        embla.scrollNext();
        accumRef.current = 0;
        lastStepAtRef.current = now;
      } else if (accumRef.current <= -WHEEL_THRESHOLD) {
        embla.scrollPrev();
        accumRef.current = 0;
        lastStepAtRef.current = now;
      }
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      node.removeEventListener("wheel", onWheel);
      clearTimeout(idleTimerRef.current);
      accumRef.current = 0;
    };
  }, [embla, count, stageRef]);

  useEffect(() => {
    if (!listenGlobalKeys || !embla || count <= 1) return undefined;

    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(document.activeElement)) return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        embla.scrollNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        embla.scrollPrev();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [listenGlobalKeys, embla, count]);

  const handleKeyDown = useCallback(
    (event) => {
      if (!embla || count <= 1) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        embla.scrollNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        embla.scrollPrev();
      }
    },
    [embla, count]
  );

  return { handleKeyDown };
}
