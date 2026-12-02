/**
 * @fileoverview Device Navigation Sheet displaying selected user or check-in target details,
 * real-time compass bearing, distance, travel time estimates, and native Google Maps navigation handoff.
 */

import React, { useState } from 'react';
import { Compass, ExternalLink, Footprints, Car, Navigation, X } from 'lucide-react';
import Avatar from './Avatar.jsx';
import {
  bearingToCardinal,
  buildGoogleMapsNavigationUrl,
  calculateBearing,
  calculateDistanceMeters,
  estimateTravelTime,
  formatCoordinates,
  formatDistance,
} from '../utils/geoMath.js';

/**
 * Renders live navigation metrics and turn-by-turn handoff controls for a selected map pin.
 * @param {object} props
 */
export default function NavigationSheet({ myLocation, target, onClose }) {
  const [travelMode, setTravelMode] = useState('driving');

  if (!target) {
    return null;
  }

  const distanceMeters = myLocation ? calculateDistanceMeters(myLocation, target) : 0;
  const bearingDeg = myLocation ? calculateBearing(myLocation, target) : 0;
  const cardinal = bearingToCardinal(bearingDeg);
  const etaText = estimateTravelTime(distanceMeters, travelMode === 'walking' ? 'walk' : 'drive');
  const mapsNavUrl = buildGoogleMapsNavigationUrl(target, travelMode, myLocation);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-lg p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {target.targetType === 'user' ? (
            <Avatar
              src={target.avatarDataUrl}
              name={target.displayName}
              size="md"
              isLive={Boolean(target.isSharing)}
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 truncate">{target.title}</h3>
            <p className="text-xs text-slate-500 font-mono-tabular truncate">
              {formatCoordinates(target.lat, target.lng)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation panel"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Optional check-in photo & caption preview */}
      {target.targetType === 'checkin' && (
        <div className="space-y-2">
          {target.photoDataUrl && (
            <div className="w-full h-36 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
              <img
                src={target.photoDataUrl}
                alt={target.placeLabel}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <p className="text-sm text-slate-700 leading-snug">{target.caption}</p>
          <p className="text-xs text-slate-500">Shared by {target.authorName}</p>
        </div>
      )}

      {/* Travel Mode Segmented Control */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => setTravelMode('driving')}
          className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
            travelMode === 'driving'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Car className="w-3.5 h-3.5" />
          <span>Drive</span>
        </button>
        <button
          type="button"
          onClick={() => setTravelMode('walking')}
          className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
            travelMode === 'walking'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Footprints className="w-3.5 h-3.5" />
          <span>Walk</span>
        </button>
      </div>

      {/* Live Telemetry Row (clean unboxed metrics with tabular figures) */}
      <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-center">
        <div>
          <div className="text-[11px] text-slate-500">Distance</div>
          <div className="text-sm font-semibold text-slate-900 font-mono-tabular">
            {formatDistance(distanceMeters)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">Est. Time</div>
          <div className="text-sm font-semibold text-slate-900 font-mono-tabular">{etaText}</div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">Bearing</div>
          <div className="text-sm font-semibold text-slate-900 font-mono-tabular inline-flex items-center justify-center gap-1">
            <Compass className="w-3.5 h-3.5 text-blue-600" />
            <span>{bearingDeg}° {cardinal}</span>
          </div>
        </div>
      </div>

      {/* Device Navigation Handoff */}
      <a
        href={mapsNavUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
      >
        <Navigation className="w-4 h-4" />
        <span>Start Device Navigation</span>
        <ExternalLink className="w-3.5 h-3.5 opacity-80" />
      </a>
    </div>
  );
}
