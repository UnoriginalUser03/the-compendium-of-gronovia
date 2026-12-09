import { useEffect } from "react";
import { useMap } from "react-leaflet";
import { FullScreen } from "leaflet.fullscreen";
import { Maximize, Minimize } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import type { MapInputMode } from "../LeafletTypes";

const fullscreenPageClass = "map-fullscreen-active";

// Extend FullScreen type to include internal 'link' property
interface FullScreenWithLink extends FullScreen {
    link: HTMLAnchorElement;
}

export default function LeafletFullscreen({ inputMode }: { inputMode: MapInputMode }) {
    const map = useMap();

    useEffect(() => {
        if (!map) return;

        // Create the fullscreen control
        const fsControl = new FullScreen({
            position: "topleft",
            forcePseudoFullscreen: inputMode === "touch",
            content: renderToStaticMarkup(
                <span><Maximize /></span>
            )
        }) as FullScreenWithLink;

        map.addControl(fsControl);

        // Event handlers to swap icons
        const handleEnter = () => {
            document.body.classList.add(fullscreenPageClass);
            fsControl.link.innerHTML = renderToStaticMarkup(
                <span><Minimize /></span>
            );

        };

        const handleExit = () => {
            document.body.classList.remove(fullscreenPageClass);
            fsControl.link.innerHTML = renderToStaticMarkup(
                <span><Maximize /></span>
            );
        };

        map.on("enterFullscreen", handleEnter);
        map.on("exitFullscreen", handleExit);

        let resizeTimer: number | null = null;
        const handleResize = () => {
            if (!map._isFullscreen) return;
            if (resizeTimer !== null) window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(() => {
                map.invalidateSize();
                resizeTimer = null;
            }, 150);
        };

        window.addEventListener("resize", handleResize);
        window.addEventListener("orientationchange", handleResize);

        // Cleanup on unmount
        return () => {
            document.body.classList.remove(fullscreenPageClass);
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("orientationchange", handleResize);
            if (resizeTimer !== null) window.clearTimeout(resizeTimer);
            map.removeControl(fsControl);
            map.off("enterFullscreen", handleEnter);
            map.off("exitFullscreen", handleExit);
        };
    }, [inputMode, map]);

    return null;
}