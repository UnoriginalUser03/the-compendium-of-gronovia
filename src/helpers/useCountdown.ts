import { useEffect, useState } from "react";
import { getTimeParts } from "./eventUtils";

const DEFAULT_DURATION_MS = 60 * 60 * 1000;

export function useCountdown(
  start: Date,
  end: Date | null,
  status?: number
) {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const startMs = start.getTime();
  const endMs = end
    ? end.getTime()
    : startMs + DEFAULT_DURATION_MS;

  const isCanceled = status === 4;
  const isCompleted = status === 3;

  let isLive = false;
  let isPast = false;
  let isUpcoming = false;

  if (status === 2) {
    isLive = true;
  } else if (status === 3 || status === 4) {
    isPast = true;
  } else {
    if (now < startMs) {
      isUpcoming = true;
    } else if (now >= startMs && now <= endMs) {
      isLive = true;
    } else {
      isPast = true;
    }
  }

  // Countdown only for upcoming events
  const diff = isUpcoming ? startMs - now : 0;

  return {
    isLive,
    isPast,
    isUpcoming,
    isCanceled,
    isCompleted,
    timeParts: isUpcoming ? getTimeParts(diff) : null,
  };
}