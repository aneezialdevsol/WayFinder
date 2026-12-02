/**
 * @fileoverview Interactive real-time social mapping canvas component.
 * Projects live WGS84 user coordinates and geo-tagged check-ins onto a pan/zoom cartographic canvas
 * with directional heading cones, GPS accuracy halos, and live navigation route vectors.
 */

import React, { useMemo, useRef, useState } from 'react';
import { Compass, Crosshair, MapPin, Minus, Plus } from 'lucide-react';
import Avatar from './Avatar.jsx';
import { formatDistance, calculateDistanceMeters } from '../utils/geoMath.js';

/**
 * Projects a WGS84 lat/lng pair into pixel offsets around a center coordinate.
 * Uses equirectangular local tangent approximation, accurate across city/regional scales.
 */
function projectToViewport(point, center, pixelsPerDegreeLat, width, height) {
  const cosLat = Math.max(0.2, Math.cos((center.lat * Math.PI) / 180));
  const dx = (point.lng - center.lng) * cosLat * pixelsPerDegreeLat;
  const dy = (center.lat - point.lat) * pixelsPerDegreeLat;
  return {
    x: width / 2 + dx,
    y: height / 2 + dy,
  };
}

/**
 * Renders the interactive social map viewport with real-time user pins and route navigation line.
 * @param {object} props
 */
export default function InteractiveSocialMap({
  myLocation,
  myUid,
  activeUsers = [],
  checkIns = [],
  selectedTarget = null,
  onSelectTarget,
}) {
  const containerRef = useRef(null);
  const [zoomLevel, setZoomLevel] = useState(14); // 10 (city) to 18 (street)
  const [panOffset, setPanOffset] = useState({ lat: 0, lng: 0 });
  const [dragState, setDragState] = useState(null);
  const [size, setSize] = useState({ width: 900, height: 640 });

  // Measure container dynamically with ResizeObserver via callback ref
  const measureRef = (node) => {
    containerRef.current = node;
    if (node && typeof ResizeObserver !== 'undefined' && !node.__wayfinderObserved) {
      node.__wayfinderObserved = true;
      const updateSize = () => {
        const rect = node.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setSize({ width: rect.width, height: rect.height });
        }
      };
      updateSize();
      const ro = new ResizeObserver(updateSize);
      ro.observe(node);
    }
  };

  // Determine base map center from user's live GPS or active pins
  const baseCenter = useMemo(() => {
    if (myLocation && Number.isFinite(myLocation.lat)) {
      return { lat: myLocation.lat, lng: myLocation.lng };
    }
    if (activeUsers.length > 0) {
      return { lat: activeUsers[0].lat, lng: activeUsers[0].lng };
    }
    return { lat: 37.7955, lng: -122.3937 };
  }, [myLocation, activeUsers]);

  const mapCenter = useMemo(
    () => ({
      lat: baseCenter.lat + panOffset.lat,
      lng: baseCenter.lng + panOffset.lng,
    }),
    [baseCenter, panOffset]
  );

  // Pixels per degree latitude scales exponentially with zoomLevel
  const pixelsPerDegree = useMemo(() => 220 * Math.pow(2, zoomLevel - 10), [zoomLevel]);

  // Generate subtle geographic graticule lines anchored to real lat/lng intervals
  const gridLines = useMemo(() => {
    const stepDeg = zoomLevel >= 16 ? 0.002 : zoomLevel >= 14 ? 0.005 : zoomLevel >= 12 ? 0.02 : 0.08;
    const latSpan = size.height / pixelsPerDegree;
    const lngSpan = size.width / pixelsPerDegree;

    const minLat = Math.floor((mapCenter.lat - latSpan) / stepDeg) * stepDeg;
    const maxLat = Math.ceil((mapCenter.lat + latSpan) / stepDeg) * stepDeg;
    const minLng = Math.floor((mapCenter.lng - lngSpan) / stepDeg) * stepDeg;
    const maxLng = Math.ceil((mapCenter.lng + lngSpan) / stepDeg) * stepDeg;

    const horizontals = [];
    for (let lat = minLat; lat <= maxLat; lat += stepDeg) {
      const pt = projectToViewport({ lat, lng: mapCenter.lng }, mapCenter, pixelsPerDegree, size.width, size.height);
      if (pt.y >= -40 && pt.y <= size.height + 40) {
        horizontals.push({ y: pt.y, label: lat.toFixed(3) });
      }
    }

    const verticals = [];
    for (let lng = minLng; lng <= maxLng; lng += stepDeg) {
      const pt = projectToViewport({ lat: mapCenter.lat, lng }, mapCenter, pixelsPerDegree, size.width, size.height);
      if (pt.x >= -40 && pt.x <= size.width + 40) {
        verticals.push({ x: pt.x, label: lng.toFixed(3) });
      }
    }

    return { horizontals, verticals };
  }, [mapCenter, pixelsPerDegree, size, zoomLevel]);

  // Pointer drag handlers for smooth map panning
  function handlePointerDown(e) {
    if (e.target.closest('button') || e.target.closest('[data-pin]')) {
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragState({
      startX: e.clientX,
      startY: e.clientY,
      startOffset: panOffset,
    });
  }

  function handlePointerMove(e) {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const cosLat = Math.max(0.2, Math.cos((mapCenter.lat * Math.PI) / 180));
    setPanOffset({
      lat: dragState.startOffset.lat + dy / pixelsPerDegree,
      lng: dragState.startOffset.lng - dx / (pixelsPerDegree * cosLat),
    });
  }

  function handlePointerUp() {
    setDragState(null);
  }

  function handleRecenter() {
    setPanOffset({ lat: 0, lng: 0 });
    setZoomLevel(15);
  }

  // Project navigation route line from current user to selected target
  const routeLine = useMemo(() => {
    if (!myLocation || !selectedTarget) return null;
    const start = projectToViewport(myLocation, mapCenter, pixelsPerDegree, size.width, size.height);
    const end = projectToViewport(selectedTarget, mapCenter, pixelsPerDegree, size.width, size.height);
    const dist = calculateDistanceMeters(myLocation, selectedTarget);
    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    return { start, end, midX, midY, distLabel: formatDistance(dist) };
  }, [myLocation, selectedTarget, mapCenter, pixelsPerDegree, size]);

  return (
    <div
      ref={measureRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-full h-full min-h-[420px] overflow-hidden select-none bg-[#EEF2F6] touch-none cursor-grab active:cursor-grabbing"
    >
      {/* Topographic Cartographic Vector Layer */}
      <svg
        width={size.width}
        height={size.height}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="mapVignette" cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#E2E8F0" stopOpacity="0.65" />
          </radialGradient>
        </defs>
        <rect width={size.width} height={size.height} fill="url(#mapVignette)" />

        {/* Real coordinate gridlines */}
        {gridLines.horizontals.map((line, idx) => (
          <g key={`h-${idx}`}>
            <line
              x1={0}
              y1={line.y}
              x2={size.width}
              y2={line.y}
              stroke="#CBD5E1"
              strokeWidth={idx % 2 === 0 ? 1 : 0.6}
              strokeDasharray={idx % 2 === 0 ? undefined : '4 4'}
            />
            <text
              x={10}
              y={line.y - 4}
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {line.label}°
            </text>
          </g>
        ))}

        {gridLines.verticals.map((line, idx) => (
          <g key={`v-${idx}`}>
            <line
              x1={line.x}
              y1={0}
              x2={line.x}
              y2={size.height}
              stroke="#CBD5E1"
              strokeWidth={idx % 2 === 0 ? 1 : 0.6}
              strokeDasharray={idx % 2 === 0 ? undefined : '4 4'}
            />
            <text
              x={line.x + 4}
              y={14}
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {line.label}°
            </text>
          </g>
        ))}

        {/* Active Navigation Vector Line */}
        {routeLine && (
          <g>
            <line
              x1={routeLine.start.x}
              y1={routeLine.start.y}
              x2={routeLine.end.x}
              y2={routeLine.end.y}
              stroke="#1D4ED8"
              strokeOpacity="0.22"
              strokeWidth={10}
              strokeLinecap="round"
            />
            <line
              x1={routeLine.start.x}
              y1={routeLine.start.y}
              x2={routeLine.end.x}
              y2={routeLine.end.y}
              stroke="#2563EB"
              strokeWidth={3.5}
              strokeDasharray="8 6"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>

      {/* Distance callout midpoint on active route */}
      {routeLine && (
        <div
          style={{ left: `${routeLine.midX}px`, top: `${routeLine.midY}px` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none bg-slate-900 text-white px-2.5 py-1 rounded-lg text-xs font-medium font-mono-tabular shadow-md"
        >
          {routeLine.distLabel}
        </div>
      )}

      {/* Geo-Tagged Check-In Pins */}
      {checkIns.map((pin) => {
        const pos = projectToViewport(pin, mapCenter, pixelsPerDegree, size.width, size.height);
        if (pos.x < -50 || pos.x > size.width + 50 || pos.y < -50 || pos.y > size.height + 50) {
          return null;
        }
        const isSelected = selectedTarget?.id === pin.id && selectedTarget?.targetType === 'checkin';

        return (
          <button
            key={pin.id}
            type="button"
            data-pin="checkin"
            onClick={() =>
              onSelectTarget({
                ...pin,
                targetType: 'checkin',
                title: pin.placeLabel,
              })
            }
            style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
            className={`absolute -translate-x-1/2 -translate-y-full min-w-[44px] min-h-[44px] flex flex-col items-center justify-end group transition-transform ${
              isSelected ? 'z-30 scale-110' : 'z-10 hover:scale-105'
            }`}
            aria-label={`Check-in at ${pin.placeLabel}`}
          >
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-sm transition-colors ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-700'
                  : 'bg-white text-slate-900 border-slate-200'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="text-xs font-medium max-w-[110px] truncate">{pin.placeLabel}</span>
            </div>
            <div
              className={`w-2 h-2 rotate-45 -mt-1 border-r border-b ${
                isSelected ? 'bg-blue-600 border-blue-700' : 'bg-white border-slate-200'
              }`}
            />
          </button>
        );
      })}

      {/* Live Sharing User Pins */}
      {activeUsers.map((userLoc) => {
        const pos = projectToViewport(userLoc, mapCenter, pixelsPerDegree, size.width, size.height);
        if (pos.x < -60 || pos.x > size.width + 60 || pos.y < -60 || pos.y > size.height + 60) {
          return null;
        }
        const isMe = userLoc.uid === myUid;
        const isSelected =
          selectedTarget?.uid === userLoc.uid && selectedTarget?.targetType === 'user';

        return (
          <button
            key={userLoc.uid}
            type="button"
            data-pin="user"
            onClick={() =>
              onSelectTarget({
                ...userLoc,
                targetType: 'user',
                title: isMe ? `${userLoc.displayName} (You)` : userLoc.displayName,
              })
            }
            style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-[48px] min-h-[48px] flex flex-col items-center justify-center transition-transform ${
              isSelected ? 'z-30 scale-110' : isMe ? 'z-20' : 'z-[15] hover:scale-105'
            }`}
            aria-label={`Locate ${userLoc.displayName}`}
          >
            {/* GPS Accuracy Halo for current user */}
            {isMe && (
              <span className="absolute w-16 h-16 rounded-full bg-blue-500/15 border border-blue-500/30 pointer-events-none" />
            )}
            <div className="relative">
              <Avatar
                src={userLoc.avatarDataUrl}
                name={userLoc.displayName}
                size="md"
                isLive={Boolean(userLoc.isSharing)}
              />
              {/* Heading Cone Badge */}
              <span
                style={{ transform: `rotate(${userLoc.heading || 0}deg)` }}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center shadow"
              >
                <Compass className="w-3 h-3" />
              </span>
            </div>
            <span
              className={`mt-1 px-2 py-0.5 rounded-md text-[11px] font-medium shadow-sm whitespace-nowrap max-w-[120px] truncate ${
                isSelected
                  ? 'bg-blue-600 text-white'
                  : isMe
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-900 border border-slate-200'
              }`}
            >
              {isMe ? 'You' : userLoc.displayName}
            </span>
          </button>
        );
      })}

      {/* Floating Map Zoom & Recenter Controls */}
      <div className="absolute right-4 top-4 z-30 flex flex-col gap-2">
        <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl shadow-sm flex flex-col overflow-hidden">
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(18, z + 1))}
            aria-label="Zoom in map"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors border-b border-slate-100"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(10, z - 1))}
            aria-label="Zoom out map"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Recenter map on my location"
          className="min-w-[44px] min-h-[44px] bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl shadow-sm flex items-center justify-center text-blue-600 hover:bg-blue-50 transition-colors"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>

      {/* Subtle Bottom-Left Scale / Coordinate Readout */}
      <div className="absolute left-4 bottom-4 z-20 pointer-events-none bg-white/90 backdrop-blur-md border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600 font-mono-tabular shadow-sm">
        <span>{mapCenter.lat.toFixed(4)}, {mapCenter.lng.toFixed(4)}</span>
        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
        <span>Z{zoomLevel}</span>
      </div>
    </div>
  );
}
