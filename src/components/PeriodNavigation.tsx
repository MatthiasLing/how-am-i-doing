import { useCallback, useRef, useState, type TouchEvent, type WheelEvent } from "react";

export type PeriodDirection = "next" | "previous";

export function periodContentClassName(
  direction: PeriodDirection,
  isDragging: boolean,
  isSettling: boolean,
  baseClass = "period-content",
) {
  return `${baseClass} ${direction}${isDragging ? " dragging" : ""}${isSettling ? " settling" : ""}`;
}

export function usePeriodNavigation(onNext: () => void, onPrevious: () => void) {
  const touchStart = useRef<{ x: number; y: number; width: number } | null>(null);
  const wheelDistance = useRef(0);
  const wheelCommitted = useRef(false);
  const wheelEndTimer = useRef<number | null>(null);
  const gestureLocked = useRef(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isSettling, setIsSettling] = useState(false);

  const navigate = useCallback((direction: -1 | 1) => {
    if (gestureLocked.current) return;

    if (direction === -1) onPrevious();
    else onNext();
  }, [onNext, onPrevious]);

  const handleWheel = useCallback((event: WheelEvent<HTMLElement>) => {
    const horizontalDelta = event.shiftKey ? event.deltaY : event.deltaX;
    if (horizontalDelta === 0) return;

    if (wheelEndTimer.current !== null) window.clearTimeout(wheelEndTimer.current);
    wheelEndTimer.current = window.setTimeout(() => {
      wheelDistance.current = 0;
      wheelCommitted.current = false;
    }, 180);
    if (wheelCommitted.current) return;

    wheelDistance.current += horizontalDelta;
    if (Math.abs(wheelDistance.current) < 35) return;

    event.preventDefault();
    const direction = wheelDistance.current > 0 ? 1 : -1;
    wheelDistance.current = 0;
    wheelCommitted.current = true;
    navigate(direction);
  }, [navigate]);

  const handleTouchStart = useCallback((event: TouchEvent<HTMLElement>) => {
    if (gestureLocked.current) return;

    const touch = event.touches[0];
    if (!touch) return;

    touchStart.current = {
      x: touch.clientX,
      y: touch.clientY,
      width: event.currentTarget.clientWidth,
    };
  }, []);

  const handleTouchMove = useCallback((event: TouchEvent<HTMLElement>) => {
    if (!touchStart.current) return;

    const touch = event.touches[0];
    if (!touch) return;

    const distanceX = touch.clientX - touchStart.current.x;
    const distanceY = touch.clientY - touchStart.current.y;
    if (Math.abs(distanceX) <= Math.abs(distanceY)) return;

    event.preventDefault();
    setDragOffset(Math.max(-touchStart.current.width, Math.min(touchStart.current.width, distanceX)));
  }, []);

  const handleTouchEnd = useCallback((event: TouchEvent<HTMLElement>) => {
    if (!touchStart.current) return;

    const touch = event.changedTouches[0];
    if (!touch) return;

    const { width } = touchStart.current;
    const distance = touch.clientX - touchStart.current.x;
    const threshold = width * 0.5;
    touchStart.current = null;
    if (Math.abs(distance) < threshold) {
      setDragOffset(0);
      return;
    }

    const direction = distance < 0 ? 1 : -1;
    gestureLocked.current = true;
    setIsSettling(true);
    setDragOffset(direction * width);
    window.setTimeout(() => {
      navigate(direction);
      setDragOffset(0);
      setIsSettling(false);
      gestureLocked.current = false;
    }, 560);
  }, [navigate]);

  return {
    onTouchEnd: handleTouchEnd,
    onTouchMove: handleTouchMove,
    onTouchStart: handleTouchStart,
    onWheel: handleWheel,
    dragOffset,
    isSettling,
    isDragging: dragOffset !== 0 && !isSettling,
  };
}

export default function PeriodNavigation({
  isCurrent,
  label,
  labelId,
  onToday,
}: {
  isCurrent: boolean;
  label: string | number;
  labelId: string;
  onToday: () => void;
}) {
  return (
    <div
      aria-label="Navigate period"
      className="period-navigation"
    >
      <p className="period-label" id={labelId} key={label}>{label}</p>
      {!isCurrent && <button className="period-today-button" onClick={onToday} type="button">Today</button>}
    </div>
  );
}
