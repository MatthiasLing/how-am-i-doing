import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import useEmblaCarousel, { type EmblaViewportRefType } from "embla-carousel-react";

const wheelThreshold = 35;
const wheelGestureEndMs = 80;
const wheelReflickDelayMs = 120;
const wheelReflickFactor = 2.2;
const wheelReflickMinMagnitude = 12;

export function usePeriodCarousel(
  periodKey: number,
  onNext: () => void,
  onPrevious: () => void,
) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    dragFree: false,
    duration: 35,
    loop: false,
    skipSnaps: false,
    slidesToScroll: 1,
    startIndex: 1,
  });
  const viewportNode = useRef<HTMLElement | null>(null);
  const wheelDistance = useRef(0);
  const wheelGestureTimer = useRef<number | null>(null);
  const wheelCommitted = useRef(false);
  const wheelCommittedAt = useRef(0);
  const wheelLastMagnitude = useRef(0);
  const wheelDirection = useRef(0);
  const navigationPending = useRef(false);

  const setViewportRef: EmblaViewportRefType = useCallback((node) => {
    viewportNode.current = node;
    emblaRef(node);
  }, [emblaRef]);

  useEffect(() => {
    if (!emblaApi) return;

    const handleSelect = () => {
      if (emblaApi.selectedScrollSnap() === 0) onPrevious();
      if (emblaApi.selectedScrollSnap() === 2) onNext();
    };

    emblaApi.on("select", handleSelect);
    return () => {
      emblaApi.off("select", handleSelect);
    };
  }, [emblaApi, onNext, onPrevious]);

  useLayoutEffect(() => {
    if (!emblaApi) return;

    navigationPending.current = false;
    wheelDistance.current = 0;
    emblaApi.reInit({ startIndex: 1 });
    emblaApi.scrollTo(1, true);
  }, [emblaApi, periodKey]);

  useEffect(() => {
    const node = viewportNode.current;
    if (!emblaApi || !node) return;

    const handleWheel = (event: WheelEvent) => {
      const horizontalDelta = event.shiftKey ? event.deltaY : event.deltaX;
      const verticalDelta = event.shiftKey ? 0 : event.deltaY;
      if (horizontalDelta === 0 || Math.abs(horizontalDelta) < Math.abs(verticalDelta)) return;

      event.preventDefault();

      if (wheelGestureTimer.current !== null) window.clearTimeout(wheelGestureTimer.current);
      wheelGestureTimer.current = window.setTimeout(() => {
        wheelDistance.current = 0;
        wheelCommitted.current = false;
        wheelLastMagnitude.current = 0;
        wheelDirection.current = 0;
        wheelGestureTimer.current = null;
      }, wheelGestureEndMs);

      const now = performance.now();
      const direction = Math.sign(horizontalDelta);
      const magnitude = Math.abs(horizontalDelta);
      const reversed = wheelDirection.current !== 0 && direction !== wheelDirection.current;
      const reflick = wheelCommitted.current
        && now - wheelCommittedAt.current >= wheelReflickDelayMs
        && magnitude >= wheelLastMagnitude.current * wheelReflickFactor
        && magnitude >= wheelReflickMinMagnitude;

      if (reversed || reflick) {
        wheelDistance.current = 0;
        wheelCommitted.current = false;
      }
      wheelDirection.current = direction;
      wheelLastMagnitude.current = magnitude;

      if (navigationPending.current || wheelCommitted.current) return;

      if (direction !== Math.sign(wheelDistance.current)) wheelDistance.current = 0;
      wheelDistance.current += horizontalDelta;
      if (Math.abs(wheelDistance.current) < wheelThreshold) return;

      const target = direction > 0 ? 2 : 0;
      if (direction > 0 ? !emblaApi.canScrollNext() : !emblaApi.canScrollPrev()) return;

      wheelCommitted.current = true;
      wheelCommittedAt.current = now;
      navigationPending.current = true;
      wheelDistance.current = 0;
      emblaApi.scrollTo(target, true);
    };

    node.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      node.removeEventListener("wheel", handleWheel);
      if (wheelGestureTimer.current !== null) {
        window.clearTimeout(wheelGestureTimer.current);
        wheelGestureTimer.current = null;
      }
    };
  }, [emblaApi]);

  return { emblaRef: setViewportRef };
}
