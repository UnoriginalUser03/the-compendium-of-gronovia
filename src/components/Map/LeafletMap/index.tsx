import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { MapContainer, ImageOverlay } from "react-leaflet";

import useBaseUrl from "@docusaurus/useBaseUrl";

import LeafletMarker from "../LeafletMarker";
import LeafletDevCoords from "../LeafletDevCoords";
import LeafletFullscreen from "../LeafletFullscreen";
import LeafletRecenter from "../LeafletRecenter";
import LeafletDistancePanel from "../LeafletDistancePanel";
import LeafletMeasure from "../LeafletMeasure";
import LeafletInteractionController from "../LeafletInteractionController";
import LeafletLayersPanel from "../LeafletLayersPanel";
import LeafletMapControls from "../LeafletMapControls";
import LeafletViewTracker from "../LeafletViewController";
import LeafletMarkerEditorModal from "../LeafletMarkerEditorModal";
import LeafletShareModal from "../LeafletShareModal";
import LeafletLoadModal from "../LeafletLoadModal";

import type { LeafletMapProps, MapInputMode } from "../LeafletTypes";
import LeafletContextMenu from "../LeafletContextMenu";
import LeafletLoadErrorModal from "../LeafletLoadErrorModal";

type MapMarker = NonNullable<LeafletMapProps["markers"]>[number];
const EMPTY_MARKERS: MapMarker[] = [];

export default function LeafletMap({
  image,
  bounds,
  markers = EMPTY_MARKERS,
  userMarkers = EMPTY_MARKERS,
  scaleRatio = 1,

  measureEnabled = false,
  setMeasureEnabled,

  handleDeleteMarker,

  setUserMarkers,

  displayDistance = null,
  travelInfo = [],

  onHoverDistanceChange,
  onSelectedDistanceChange,

  onStartCreateMarker,

  dialog,
  setDialog,

  selectedLineId,
  setSelectedLineId,

  visibleMarkerTypes,
  setVisibleMarkerTypes,

  layersOpen,
  setLayersOpen,

  onSave,
  onLoad,
  onShare,

  camera,
  setCamera,

  animateCamera,
  setAnimateCamera,

  systemDefaultCamera,

  userDefaultCamera,

  hasUserDefault,

  onRecenter,
  onSaveUserDefaultCamera,
  onClearUserDefaultCamera,

  contextMenu,

  selectedMarkerId,
  setSelectedMarkerId,

  lockAllMarkers,
  unlockAllMarkers,
  lockState,

  onLinkCopied,
  linkCopied,
  
  setIsAtDefaultView,
  isAtDefaultView
}: LeafletMapProps) {

  const [inputMode] = useState<MapInputMode>(() => {
    const hasTouchInput =
      typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;
    const hasCoarsePointer =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;

    return hasTouchInput || hasCoarsePointer ? "touch" : "mouse";
  });
  const [createMarkerMode, setCreateMarkerMode] = useState(false);
  const imageUrl = useBaseUrl(image);
  const [imageResult, setImageResult] = useState<{
    url: string;
    status: "ready" | "error";
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let decoding = false;
    const preloadImage = new Image();
    preloadImage.decoding = "async";

    const setImageReady = () => {
      if (decoding) return;
      decoding = true;
      preloadImage.decode().then(
        () => {
          if (!cancelled) setImageResult({ url: imageUrl, status: "ready" });
        },
        () => {
          if (!cancelled) setImageResult({ url: imageUrl, status: "error" });
        }
      );
    };

    preloadImage.onload = setImageReady;
    preloadImage.onerror = () => {
      if (!cancelled) setImageResult({ url: imageUrl, status: "error" });
    };
    preloadImage.src = imageUrl;

    if (preloadImage.complete && preloadImage.naturalWidth > 0) {
      setImageReady();
    }

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  const imageStatus =
    imageResult?.url === imageUrl ? imageResult.status : "loading";

  const handleMarkerEdit = useCallback(
    (marker: MapMarker) => setDialog({ mode: "edit", marker }),
    [setDialog]
  );
  const handleMarkerMove = useCallback(
    (marker: MapMarker, position: [number, number]) => {
      setUserMarkers((prev) =>
        prev.map((item) =>
          item.id === marker.id ? { ...item, position } : item
        )
      );
    },
    [setUserMarkers]
  );
  const handleMarkerMenu = useCallback(
    (marker: MapMarker, x: number, y: number) => {
      contextMenu.current?.openMarkerMenu({ marker, x, y });
    },
    [contextMenu]
  );
  const handleMarkerSelection = useCallback(
    (id: string | null) => setSelectedMarkerId(id),
    [setSelectedMarkerId]
  );
  const handleMarkerLock = useCallback(
    (marker: MapMarker) => {
      setUserMarkers((prev) =>
        prev.map((item) =>
          item.id === marker.id ? { ...item, locked: !item.locked } : item
        )
      );
    },
    [setUserMarkers]
  );
  const handleClearSelected = useCallback((id: string | null) => {
    if (id) measureRef.current?.removeLine(id);
    else measureRef.current?.clear();
  }, []);

  const visibleMarkers = useMemo(
    () =>
      [...markers, ...userMarkers].filter(
        (marker) => !marker.type || visibleMarkerTypes[marker.type]
      ),
    [markers, userMarkers, visibleMarkerTypes]
  );
  const markerElements = useMemo(
    () =>
      visibleMarkers.map((marker) => (
        <LeafletMarker
          key={marker.id}
          marker={marker}
          interactable={!measureEnabled}
          onRequestEdit={handleMarkerEdit}
          onRequestMove={handleMarkerMove}
          onRequestMarkerMenu={handleMarkerMenu}
          isSelected={selectedMarkerId === marker.id}
          onSelect={handleMarkerSelection}
          onDeselect={handleMarkerSelection}
        />
      )),
    [
      visibleMarkers,
      measureEnabled,
      handleMarkerEdit,
      handleMarkerMove,
      handleMarkerMenu,
      selectedMarkerId,
      handleMarkerSelection,
    ]
  );

  const measureRef = useRef<{
    clear: () => void;
    removeLine: (id: string) => void;
  }>(null);

  const activeCamera = userDefaultCamera ?? systemDefaultCamera;
  const onAnimationComplete = useCallback(
    () => setAnimateCamera(null),
    [setAnimateCamera]
  );

  if (imageStatus !== "ready") {
    return (
      <div
        role={imageStatus === "error" ? "alert" : "status"}
        style={{
          height: "600px",
          width: "100%",
          display: "grid",
          placeItems: "center",
        }}
      >
        {imageStatus === "error" ? "Unable to load map image." : "Loading map..."}
      </div>
    );
  }

  return (
    <MapContainer
      crs={L.CRS.Simple}
      bounds={bounds}
      center={systemDefaultCamera.center}
      zoom={systemDefaultCamera.zoom}
      maxZoom={3}
      minZoom={-3}
      style={{
        height: "600px",
        width: "100%",
        position: "relative",
      }}
      className={inputMode === "touch" ? "map-touch-input" : undefined}
    >
      {/* =====================================================
          IMAGE OVERLAY
      ===================================================== */}
      <ImageOverlay url={imageUrl} bounds={bounds} />

      {/* =====================================================
          MARKERS
      ===================================================== */}
      {markerElements}

      {/* =====================================================
          USER MARKER CREATION
      ===================================================== */}
      <LeafletContextMenu
        ref={contextMenu}
        createMarkerMode={createMarkerMode}
        setCreateMarkerMode={setCreateMarkerMode}
        onCreateMarker={onStartCreateMarker}
        onEditMarker={handleMarkerEdit}
        onDeleteMarker={handleDeleteMarker}
        onToggleLock={handleMarkerLock}
        measureEnabled={measureEnabled}
        onLockAll={lockAllMarkers}
        onUnlockAll={unlockAllMarkers}
        lockState={lockState}
      />

      {/* =====================================================
          CONTROLS
      ===================================================== */}
      <LeafletMapControls
        inputMode={inputMode}
        measureEnabled={measureEnabled}
        setMeasureEnabled={setMeasureEnabled!}
        createMarkerMode={createMarkerMode}
        setCreateMarkerMode={setCreateMarkerMode}
        selectedLineId={selectedLineId}
        onClearSelected={handleClearSelected}
        layersOpen={layersOpen}
        setLayersOpen={setLayersOpen}
        onSave={onSave}
        onLoadRequest={onLoad}
        onShareRequest={onShare}
        linkCopied={linkCopied}
      />

      {/* =====================================================
          LAYERS PANEL
      ===================================================== */}
      <LeafletLayersPanel
        open={layersOpen}
        setOpen={setLayersOpen}
        visibleMarkerTypes={visibleMarkerTypes}
        setVisibleMarkerTypes={setVisibleMarkerTypes}
        hidden={measureEnabled}
      />

      {/* =====================================================
          INTERACTION LOCK
      ===================================================== */}
      <LeafletInteractionController
        locked={dialog.mode !== "closed"}
      />

      {/* =====================================================
          DISTANCE PANEL
      ===================================================== */}
      <LeafletDistancePanel
        displayDistance={displayDistance}
        travelInfo={travelInfo}
      />

      {/* =====================================================
          MEASURE TOOL
      ===================================================== */}
      {measureEnabled && (
        <LeafletMeasure
          ref={measureRef}
          inputMode={inputMode}
          scaleRatio={scaleRatio}
          measureEnabled={measureEnabled}
          onHoverDistanceChange={onHoverDistanceChange}
          onSelectedDistanceChange={onSelectedDistanceChange}
          selectedId={selectedLineId}
          setSelectedId={setSelectedLineId}
        />
      )}

      {/* =====================================================
          CAMERA TRACKER
      ===================================================== */}
      <LeafletViewTracker
        animateCamera={animateCamera}
        setCamera={setCamera}
        onAnimationComplete={onAnimationComplete}
        defaultView={activeCamera}
        setIsAtDefaultView={setIsAtDefaultView}
      />

      {/* =====================================================
          DEV + UI UTILITIES
      ===================================================== */}
      {process.env.NODE_ENV === "development" && (
        <LeafletDevCoords measureEnabled={measureEnabled} devMode />
      )}

      <LeafletFullscreen inputMode={inputMode} />

      <LeafletRecenter
        hasUserDefault={hasUserDefault}
        onRecenter={onRecenter}
        onSaveDefault={onSaveUserDefaultCamera}
        onClearDefault={onClearUserDefaultCamera}
        isRecentered={isAtDefaultView}
      />

      {/* =====================================================
          MODALS
      ===================================================== */}
      <LeafletMarkerEditorModal
        dialog={dialog}
        setDialog={setDialog}
        setUserMarkers={setUserMarkers}
      />

      <LeafletShareModal
        dialog={dialog}
        setDialog={setDialog}
        visibleMarkerTypes={visibleMarkerTypes}
        selectedMarkerId={selectedMarkerId}
        userMarkers={userMarkers}
        sessionCamera={camera ?? systemDefaultCamera}
        userDefaultCamera={userDefaultCamera ?? systemDefaultCamera}
        onLinkCopied={onLinkCopied}
      />

      <LeafletLoadModal
        dialog={dialog}
        setDialog={setDialog}
        setUserMarkers={setUserMarkers}
        setVisibleMarkerTypes={setVisibleMarkerTypes}
        setUserDefaultCamera={onSaveUserDefaultCamera}
        setCamera={setCamera}
        setAnimateCamera={setAnimateCamera}
        setSelectedMarker={setSelectedMarkerId}
      />

      <LeafletLoadErrorModal
        dialog={dialog}
        setDialog={setDialog}
      />
    </MapContainer>
  );
}