/**
 * @fileoverview Real-time social directory displaying active sharing users and geo-tagged check-ins.
 * Provides instant search, distance calculation from current user, and one-tap map navigation selection.
 */

import React, { useMemo, useState } from 'react';
import { Camera, MapPin, Navigation, Search, Trash2, Users } from 'lucide-react';
import Avatar from './Avatar.jsx';
import { calculateDistanceMeters, formatDistance } from '../utils/geoMath.js';

/**
 * Renders the live people & check-ins directory panel.
 * @param {object} props
 */
export default function PeopleFeed({
  myUid,
  myLocation,
  activeLocations = [],
  discoverableProfiles = [],
  checkIns = [],
  onSelectTarget,
  onOpenCheckInComposer,
  onDeleteCheckIn,
}) {
  const [tab, setTab] = useState('people'); // 'people' | 'checkins'
  const [searchQuery, setSearchQuery] = useState('');

  // Merge live locations with profile metadata (bio, statusText, username)
  const mergedPeople = useMemo(() => {
    const profileMap = new Map(discoverableProfiles.map((p) => [p.uid, p]));
    const locationMap = new Map(activeLocations.map((l) => [l.uid, l]));

    const combined = [];
    for (const loc of activeLocations) {
      const prof = profileMap.get(loc.uid) || {};
      combined.push({
        ...prof,
        ...loc,
        distanceMeters: myLocation ? calculateDistanceMeters(myLocation, loc) : null,
      });
    }

    // Also include discoverable profiles that aren't currently sharing live GPS
    for (const prof of discoverableProfiles) {
      if (!locationMap.has(prof.uid)) {
        combined.push({
          ...prof,
          isSharing: false,
          distanceMeters: null,
        });
      }
    }

    const q = searchQuery.trim().toLowerCase();
    return combined
      .filter((item) => {
        if (!q) return true;
        return (
          (item.displayName || '').toLowerCase().includes(q) ||
          (item.username || '').toLowerCase().includes(q) ||
          (item.statusText || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.uid === myUid) return -1;
        if (b.uid === myUid) return 1;
        if (a.isSharing && !b.isSharing) return -1;
        if (!a.isSharing && b.isSharing) return 1;
        return (a.distanceMeters ?? 99999999) - (b.distanceMeters ?? 99999999);
      });
  }, [activeLocations, discoverableProfiles, myLocation, myUid, searchQuery]);

  const filteredCheckIns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return checkIns
      .filter((item) => {
        if (!q) return true;
        return (
          (item.placeLabel || '').toLowerCase().includes(q) ||
          (item.caption || '').toLowerCase().includes(q) ||
          (item.authorName || '').toLowerCase().includes(q)
        );
      })
      .map((item) => ({
        ...item,
        distanceMeters: myLocation ? calculateDistanceMeters(myLocation, item) : null,
      }));
  }, [checkIns, myLocation, searchQuery]);

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Search & Filter Header */}
      <div className="p-4 border-b border-slate-100 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tab === 'people' ? 'Search explorers or status...' : 'Search places or captions...'}
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('people')}
            className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'people'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>People ({mergedPeople.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('checkins')}
            className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'checkins'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Check-Ins ({filteredCheckIns.length})</span>
          </button>
        </div>
      </div>

      {/* Scrollable Directory List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {tab === 'people' ? (
          mergedPeople.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No active explorers found matching your filter.
            </div>
          ) : (
            mergedPeople.map((person) => {
              const isMe = person.uid === myUid;
              return (
                <div
                  key={person.uid}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={person.avatarDataUrl}
                      name={person.displayName}
                      size="md"
                      isLive={Boolean(person.isSharing)}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {person.displayName}
                        </span>
                        {isMe && (
                          <span className="text-xs text-slate-500 font-medium">(You)</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {person.statusText || `@${person.username || 'explorer'}`}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 font-mono-tabular">
                        <span>{person.isSharing ? 'Live GPS' : 'Offline'}</span>
                        {person.distanceMeters !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{isMe ? 'Current' : `${formatDistance(person.distanceMeters)} away`}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {person.isSharing && Number.isFinite(person.lat) && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectTarget({
                          ...person,
                          targetType: 'user',
                          title: isMe ? `${person.displayName} (You)` : person.displayName,
                        })
                      }
                      aria-label={`Navigate to ${person.displayName}`}
                      className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:border-blue-600 hover:text-blue-600 transition-colors shrink-0"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Track</span>
                    </button>
                  )}
                </div>
              );
            })
          )
        ) : (
          <>
            <div className="p-4">
              <button
                type="button"
                onClick={onOpenCheckInComposer}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
              >
                <Camera className="w-4 h-4" />
                <span>Drop Photo Check-In Here</span>
              </button>
            </div>
            {filteredCheckIns.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No map check-ins yet. Capture a photo from your device to pin a spot.
              </div>
            ) : (
              filteredCheckIns.map((pin) => (
                <div key={pin.id} className="p-4 space-y-2.5 hover:bg-slate-50/80 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={pin.authorAvatar} name={pin.authorName} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {pin.placeLabel}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {pin.authorName}
                          {pin.distanceMeters !== null && (
                            <>
                              <span className="mx-1" aria-hidden="true">·</span>
                              <span className="font-mono-tabular">{formatDistance(pin.distanceMeters)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectTarget({
                            ...pin,
                            targetType: 'checkin',
                            title: pin.placeLabel,
                          })
                        }
                        className="min-h-[38px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:border-blue-600 hover:text-blue-600 transition-colors"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Route</span>
                      </button>
                      {pin.authorId === myUid && (
                        <button
                          type="button"
                          onClick={() => onDeleteCheckIn(pin.id)}
                          aria-label="Delete check-in"
                          className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {pin.photoDataUrl && (
                    <div className="w-full h-36 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                      <img
                        src={pin.photoDataUrl}
                        alt={pin.placeLabel}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <p className="text-sm text-slate-700 leading-relaxed">{pin.caption}</p>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}
