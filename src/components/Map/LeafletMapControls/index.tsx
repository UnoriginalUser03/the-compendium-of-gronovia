import { useMap } from "react-leaflet";
import LeafletControl from "../LeafletControl";
import { Filter, Ruler, X, Trash2, Trash, Download, FolderOpen, Share2, Check, MapPin } from "lucide-react";
import { Map } from "leaflet";
import type { MapInputMode } from "../LeafletTypes";

type Props = {
  inputMode: MapInputMode;
  layersOpen: boolean;
  setLayersOpen: (v: boolean) => void;
  measureEnabled: boolean;
  setMeasureEnabled: (v: boolean) => void;
  createMarkerMode: boolean;
  setCreateMarkerMode: (v: boolean) => void;
  selectedLineId: string | null;
  onClearSelected: (id: string | null) => void;
  onSave?: () => void;
  onLoadRequest?: () => void;
  onShareRequest?: (map: Map | null) => void;
  linkCopied: boolean;
};

export default function LeafletMapControls({
  inputMode,
  layersOpen,
  setLayersOpen,
  measureEnabled,
  setMeasureEnabled,
  createMarkerMode,
  setCreateMarkerMode,
  selectedLineId,
  onClearSelected,
  onSave,
  onLoadRequest,
  onShareRequest,
  linkCopied,
}: Props) {
  const map = useMap();

  return (
    <LeafletControl position="topright">
      <div className="leaflet-bar">

        {/* Measure toggle */}
        <a
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setCreateMarkerMode(false);
            setMeasureEnabled(!measureEnabled);
          }}
          title="Measure"
          aria-label="Toggle measure tool"
        >
          <span>{measureEnabled ? <X size={18} /> : <Ruler size={18} />}</span>
        </a>

        {/* Measure actions (only when enabled) */}
        {measureEnabled && (
          <a
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClearSelected(selectedLineId);
            }}
            title={selectedLineId ? "Delete selected line" : "Clear all"}
          >
            <span>{selectedLineId ? <Trash2 size={18} /> : <Trash size={18} />}</span>
          </a>
        )}


        {/* Layers */}
        {!measureEnabled && (
          <div>
            <a
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setCreateMarkerMode(!createMarkerMode);
              }}
              title={
                createMarkerMode
                  ? "Cancel marker placement"
                  : inputMode === "touch"
                    ? "Tap map to add marker"
                    : "Click to add marker"
              }
              aria-label={createMarkerMode ? "Cancel marker placement" : "Add marker"}
              aria-pressed={createMarkerMode}
              style={createMarkerMode ? { color: "var(--ifm-color-primary)" } : undefined}
            >
              <span><MapPin size={18} /></span>
            </a>
            <a
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setLayersOpen(!layersOpen);
              }}
              title="Layers"
            >
              <span><Filter size={18} /></span>
            </a>
            {/* Save */}
            <a
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSave?.();
              }}
              title="Save Map"
            >
              <span>
                <Download size={18} />
              </span>
            </a>

            {/* Load */}
            <a
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onLoadRequest?.();
              }}
              title="Load Map"
            >
              <span>
                <FolderOpen size={18} />
              </span>
            </a>

            {/* Share */}
            <a
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();

                onShareRequest?.(map);
              }}
              title="Share Map"
            >
              <span>
                <span>
                  {linkCopied ? <Check size={18} color={"var(--ifm-color-success)"} /> : <Share2 size={18} />}
                </span>
              </span>
            </a>
          </div>
        )}


      </div>
    </LeafletControl>
  );
}