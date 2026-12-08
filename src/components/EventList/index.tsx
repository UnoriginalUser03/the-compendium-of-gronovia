import React, { CSSProperties, useEffect, useState } from "react";
import EventCard from "./EventCard";
import type { Event } from "../../helpers/eventUtils";
import styles from "./styles.module.css";

export default function EventList({
  title,
  events,
  cardStyle,
  highlightNext = true,
  compact = false,
}: {
  title: string;
  events: Event[];
  cardStyle?: CSSProperties;
  highlightNext?: boolean;
  compact?: boolean;
}) {
  // Track time only for determining the "next" event
  const [now, setNow] = useState(Date.now());
  const needsClock =
    (highlightNext &&
      events.some((event) => new Date(event.startTime).getTime() > now)) ||
    events.some((event) => {
      if ([2, 3, 4].includes(event.status)) return false;
      const start = new Date(event.startTime).getTime();
      const end = event.endTime
        ? new Date(event.endTime).getTime()
        : start + 60 * 60 * 1000;
      return now < start || (now >= start && now <= end);
    });

  useEffect(() => {
    if (!needsClock) return;

    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [needsClock]);

  const nextEventId = highlightNext
    ? events.find((event) => new Date(event.startTime).getTime() > now)?.id
    : null;

  if (!events.length) return null;

  return (
    <div className={styles.container}>
      <h1 className="text--center">{title}</h1>

      <div>
        {events.map(event => (
          <EventCard
            key={event.id}
            event={event}
            isNext={event.id === nextEventId}
            style={cardStyle}
            compact={compact}
            now={[2, 3, 4].includes(event.status) ? 0 : now}
          />
        ))}
      </div>
    </div>
  );
}
