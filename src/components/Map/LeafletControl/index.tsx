import { useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import { createPortal } from "react-dom";

type Props = {
  position?: "topleft" | "topright" | "bottomleft" | "bottomright";
  children: React.ReactNode;
};

export default function LeafletControl({
  position = "topright",
  children,
}: Props) {
  const map = useMap();

  const controlRef = useRef<L.Control | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = L.DomUtil.create("div");
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.disableScrollPropagation(container);

    containerRef.current = container;

    const control = new L.Control({ position });
    control.onAdd = () => container;
    control.addTo(map);

    controlRef.current = control;

    setReady(true);

    return () => {
      control.remove();
      controlRef.current = null;
      containerRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    if (!controlRef.current || !containerRef.current) return;

    controlRef.current.remove();

    const control = new L.Control({ position });
    control.onAdd = () => containerRef.current!;
    control.addTo(map);

    controlRef.current = control;
  }, [position, map]);

  if (!ready || !containerRef.current) return null;

  return createPortal(children, containerRef.current);
}