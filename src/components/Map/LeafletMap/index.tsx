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
import LeafletUserMarkers from "../LeafletContextMenu";
import LeafletInteractionController from "../LeafletInteractionController";
import LeafletLayersPanel from "../LeafletLayersPanel";
import LeafletMapControls from "../LeafletMapControls";
import LeafletViewTracker from "../LeafletViewController";
import LeafletMarkerEditorModal from "../LeafletMarkerEditorModal";
import LeafletShareModal from "../LeafletShareModal";
import LeafletLoadModal from "../LeafletLoadModal";

import { LeafletMapProps } from "../LeafletTypes";
import LeafletContextMenu from "../LeafletContextMenu";
import LeafletLoadErrorModal from "../LeafletLoadErrorModal";

const EMPTY_MARKERS: NonNullable<LeafletMapProps["markers"]> = [];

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
  defaultViewSaved,
  
  setIsAtDefaultView,
  isAtDefaultView
}: LeafletMapProps) {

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
    (marker: NonNullable<LeafletMapProps["markers"]>[number]) =>
      setDialog({ mode: "edit", marker }),
    [setDialog]
  );
  const handleMarkerMove = useCallback(
    (
      marker: NonNullable<LeafletMapProps["markers"]>[number],
      position: [number, number]
    ) => {
      setUserMarkers((prev) =>
        prev.map((item) =>
          item.id === marker.id ? { ...item, position } : item
        )
      );
    },
    [setUserMarkers]
  );
  const handleMarkerMenu = useCallback(
    (
      marker: NonNullable<LeafletMapProps["markers"]>[number],
      x: number,
      y: number
    ) => {
      contextMenu.current?.openMarkerMenu({ marker, x, y });
    },
    [contextMenu]
  );
  const handleMarkerSelection = useCallback(
    (id: string | null) => setSelectedMarkerId(id),
    [setSelectedMarkerId]
  );
  const handleMarkerLock = useCallback(
    (marker: NonNullable<LeafletMapProps["markers"]>[number]) => {
      setUserMarkers((prev) =>
        prev.map((item) =>
          item.id === marker.id ? { ...item, locked: !item.locked } : item
        )
      );
    },
    [setUserMarkers]
  );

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
        onCreateMarker={onStartCreateMarker}
        onEditMarker={(m) => setDialog({ mode: "edit", marker: m })}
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
        measureEnabled={measureEnabled}
        setMeasureEnabled={setMeasureEnabled!}
        selectedLineId={selectedLineId}
        onClearSelected={(id) => {
          if (id) measureRef.current?.removeLine(id);
          else measureRef.current?.clear();
        }}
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
        onAnimationComplete={() => setAnimateCamera(null)}
        defaultView={activeCamera}
        setIsAtDefaultView={setIsAtDefaultView}
      />

      {/* =====================================================
          DEV + UI UTILITIES
      ===================================================== */}
      {process.env.NODE_ENV === "development" && (
        <LeafletDevCoords measureEnabled={measureEnabled} devMode />
      )}

      <LeafletFullscreen />

      <LeafletRecenter
        hasUserDefault={hasUserDefault}
        onRecenter={onRecenter}
        onSaveDefault={onSaveUserDefaultCamera}
        onClearDefault={onClearUserDefaultCamera}
        defaultViewSaved={defaultViewSaved}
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