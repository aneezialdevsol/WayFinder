/**
 * @fileoverview Root Wayfinder Social Mapping application component.
 * Orchestrates Firebase Auth, real-time Firestore subscriptions, device GPS tracking,
 * desktop multi-column layout, and mobile thumb-zone navigation.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Compass, Map as MapIcon, Navigation, Radio, User, Users } from 'lucide-react';
import Avatar from './components/Avatar.jsx';
import CheckInComposerModal from './components/CheckInComposerModal.jsx';
import InteractiveSocialMap from './components/InteractiveSocialMap.jsx';
import NavigationSheet from './components/NavigationSheet.jsx';
import PeopleFeed from './components/PeopleFeed.jsx';
import ProfileView from './components/ProfileView.jsx';
import SignInScreen from './components/SignInScreen.jsx';
import {
  signInWithGoogleAccount,
  signOutAccount,
  subscribeToAuthChanges,
} from './services/authService.js';
import {
  createMapCheckIn,
  deleteMapCheckIn,
  subscribeToMyCheckIns,
  subscribeToPublicCheckIns,
} from './services/checkInService.js';
import {
  DEFAULT_FALLBACK_COORDS,
  publishUserLocation,
  setLocationSharingEnabled,
  startDeviceGeolocationWatch,
  subscribeToActiveLocations,
  subscribeToMyLocation,
} from './services/locationService.js';
import {
  saveUserProfile,
  subscribeToDiscoverableProfiles,
  subscribeToMyProfile,
  updateUserAvatar,
} from './services/profileService.js';
import { formatCoordinates } from './utils/geoMath.js';

/**
 * Main Wayfinder Social Map Application.
 */
export default function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Firestore real-time state
  const [myProfile, setMyProfile] = useState(null);
  const [myLocationDoc, setMyLocationDoc] = useState(null);
  const [activeLocations, setActiveLocations] = useState([]);
  const [discoverableProfiles, setDiscoverableProfiles] = useState([]);
  const [publicCheckIns, setPublicCheckIns] = useState([]);
  const [myCheckIns, setMyCheckIns] = useState([]);

  // Local GPS & UI navigation state
  const [deviceCoords, setDeviceCoords] = useState(DEFAULT_FALLBACK_COORDS);
  const [gpsMode, setGpsMode] = useState('real_gps'); // 'real_gps' | 'simulated'
  const [gpsWarning, setGpsWarning] = useState('');
  const [isSharing, setIsSharing] = useState(true);
  const [mobileTab, setMobileTab] = useState('map'); // 'map' | 'people' | 'profile'
  const [desktopSideView, setDesktopSideView] = useState('directory'); // 'directory' | 'profile'
  const [selectedTarget, setSelectedTarget] = useState(null);
  const [showCheckInComposer, setShowCheckInComposer] = useState(false);

  const lastPublishTimeRef = useRef(0);

  // 1. Observe Firebase Auth State
  useEffect(() => {
    const unsub = subscribeToAuthChanges((user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // 2. Attach real-time Firestore listeners only once authenticated
  useEffect(() => {
    if (!authUser) {
      setMyProfile(null);
      setMyLocationDoc(null);
      setActiveLocations([]);
      setDiscoverableProfiles([]);
      setPublicCheckIns([]);
      setMyCheckIns([]);
      return undefined;
    }

    const uid = authUser.uid;
    const unsubMyProfile = subscribeToMyProfile(uid, setMyProfile);
    const unsubMyLoc = subscribeToMyLocation(uid, (docData) => {
      setMyLocationDoc(docData);
      if (docData && typeof docData.isSharing === 'boolean') {
        setIsSharing(docData.isSharing);
      }
    });
    const unsubActiveLocs = subscribeToActiveLocations(setActiveLocations);
    const unsubProfiles = subscribeToDiscoverableProfiles(setDiscoverableProfiles);
    const unsubPublicCheckIns = subscribeToPublicCheckIns(setPublicCheckIns);
    const unsubMyCheckIns = subscribeToMyCheckIns(uid, setMyCheckIns);

    return () => {
      unsubMyProfile();
      unsubMyLoc();
      unsubActiveLocs();
      unsubProfiles();
      unsubPublicCheckIns();
      unsubMyCheckIns();
    };
  }, [authUser]);

  // 3. Watch physical device GPS or run gentle simulated movement for indoor/desktop testing
  useEffect(() => {
    if (!authUser) return undefined;

    if (gpsMode === 'real_gps') {
      setGpsWarning('');
      const stopWatch = startDeviceGeolocationWatch(
        (coords) => {
          setGpsWarning('');
          setDeviceCoords(coords);
        },
        (errMessage) => {
          setGpsWarning(
            `${errMessage} Using fallback coordinates—enable Simulated Walk to test live tracking.`
          );
        }
      );
      return stopWatch;
    }

    // Simulated smooth walking trajectory when testing on desktop without physical GPS movement
    setGpsWarning('');
    const interval = setInterval(() => {
      setDeviceCoords((prev) => {
        const nextHeading = (prev.heading + 12) % 360;
        const rad = (nextHeading * Math.PI) / 180;
        const step = 0.00018;
        return {
          lat: Number((prev.lat + Math.cos(rad) * step).toFixed(6)),
          lng: Number((prev.lng + Math.sin(rad) * step).toFixed(6)),
          heading: nextHeading,
          speed: 1.4,
          accuracy: 8,
        };
      });
    }, 3500);

    return () => clearInterval(interval);
  }, [authUser, gpsMode]);

  // 4. Throttle and publish user coordinates to Firestore whenever location or sharing changes
  useEffect(() => {
    if (!authUser || !myProfile) return;

    const now = Date.now();
    if (now - lastPublishTimeRef.current < 2500 && myLocationDoc) {
      return;
    }
    lastPublishTimeRef.current = now;

    publishUserLocation({
      uid: authUser.uid,
      displayName: myProfile.displayName || authUser.displayName || 'Explorer',
      avatarDataUrl: myProfile.avatarDataUrl || '',
      lat: deviceCoords.lat,
      lng: deviceCoords.lng,
      heading: deviceCoords.heading,
      speed: deviceCoords.speed,
      accuracy: deviceCoords.accuracy,
      isSharing,
      mode: gpsMode,
    });
  }, [authUser, myProfile, deviceCoords, isSharing, gpsMode, myLocationDoc]);

  // Combine public check-ins with user's private check-ins without duplicates
  const allVisibleCheckIns = React.useMemo(() => {
    const map = new Map();
    for (const item of publicCheckIns) map.set(item.id, item);
    for (const item of myCheckIns) map.set(item.id, item);
    return Array.from(map.values()).sort((a, b) => {
      const tA = a.createdAt?.toMillis?.() ?? 0;
      const tB = b.createdAt?.toMillis?.() ?? 0;
      return tB - tA;
    });
  }, [publicCheckIns, myCheckIns]);

  // Ensure current user always appears on their own map even if sharing is paused
  const mapVisibleUsers = React.useMemo(() => {
    if (!authUser) return activeLocations;
    const hasMe = activeLocations.some((u) => u.uid === authUser.uid);
    if (hasMe) return activeLocations;
    return [
      {
        uid: authUser.uid,
        displayName: myProfile?.displayName || authUser.displayName || 'You',
        avatarDataUrl: myProfile?.avatarDataUrl || '',
        ...deviceCoords,
        isSharing,
      },
      ...activeLocations,
    ];
  }, [activeLocations, authUser, myProfile, deviceCoords, isSharing]);

  async function handleToggleSharing(nextState) {
    setIsSharing(nextState);
    if (!authUser) return;
    if (myLocationDoc) {
      await setLocationSharingEnabled(authUser.uid, nextState);
    } else {
      await publishUserLocation({
        uid: authUser.uid,
        displayName: myProfile?.displayName || authUser.displayName || 'Explorer',
        avatarDataUrl: myProfile?.avatarDataUrl || '',
        ...deviceCoords,
        isSharing: nextState,
        mode: gpsMode,
      });
    }
  }

  function handleSelectMapTarget(target) {
    setSelectedTarget(target);
    setMobileTab('map');
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Loading Wayfinder...</div>
      </div>
    );
  }

  if (!authUser) {
    return <SignInScreen onSignIn={signInWithGoogleAccount} />;
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-50 text-slate-900">
      {/* Compact Top App Bar (56px height, 3-zone header contract) */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 z-30">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <Compass className="w-5 h-5 text-blue-600" />
          <span className="text-base font-bold tracking-tight text-slate-900">Wayfinder</span>
        </div>

        {/* Center Live GPS Mode / Sharing Readout */}
        <div className="flex items-center gap-3 overflow-x-auto">
          <button
            type="button"
            onClick={() => handleToggleSharing(!isSharing)}
            className={`min-h-[36px] px-3 inline-flex items-center gap-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isSharing
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{isSharing ? 'Sharing Live' : 'Sharing Paused'}</span>
          </button>

          <button
            type="button"
            onClick={() => setGpsMode((m) => (m === 'real_gps' ? 'simulated' : 'real_gps'))}
            className="hidden sm:inline-flex min-h-[36px] px-3 items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Navigation className="w-3.5 h-3.5 text-blue-600" />
            <span>{gpsMode === 'real_gps' ? 'Device GPS' : 'Simulated Walk'}</span>
          </button>
        </div>

        {/* Right Primary Action / Profile Switch */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCheckInComposer(true)}
            className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Check In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDesktopSideView((v) => (v === 'profile' ? 'directory' : 'profile'));
              setMobileTab('profile');
            }}
            aria-label="Open profile settings"
            className="hidden lg:inline-flex items-center justify-center rounded-full"
          >
            <Avatar
              src={myProfile?.avatarDataUrl}
              name={myProfile?.displayName || authUser.displayName}
              size="sm"
              isLive={isSharing}
            />
          </button>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <div className="flex-1 min-h-0 flex relative">
        {/* Desktop Left Sidebar (People / Check-Ins / Profile) */}
        <aside className="hidden lg:flex lg:w-[380px] xl:w-[410px] shrink-0 flex-col border-r border-slate-200 bg-white min-h-0">
          <div className="grid grid-cols-2 gap-1 p-2 border-b border-slate-100 bg-slate-50">
            <button
              type="button"
              onClick={() => setDesktopSideView('directory')}
              className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                desktopSideView === 'directory'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Explorers & Pins
            </button>
            <button
              type="button"
              onClick={() => setDesktopSideView('profile')}
              className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                desktopSideView === 'profile'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Profile & Media
            </button>
          </div>

          <div className="flex-1 min-h-0">
            {desktopSideView === 'directory' ? (
              <PeopleFeed
                myUid={authUser.uid}
                myLocation={deviceCoords}
                activeLocations={activeLocations}
                discoverableProfiles={discoverableProfiles}
                checkIns={allVisibleCheckIns}
                onSelectTarget={handleSelectMapTarget}
                onOpenCheckInComposer={() => setShowCheckInComposer(true)}
                onDeleteCheckIn={deleteMapCheckIn}
              />
            ) : (
              <ProfileView
                authUser={authUser}
                profile={myProfile}
                hasLiveLocation={Boolean(myLocationDoc)}
                isSharingLocation={isSharing}
                onSaveProfile={(draft, hasLoc) => saveUserProfile(authUser.uid, draft, hasLoc)}
                onUpdateAvatar={(dataUrl, hasLoc) => updateUserAvatar(authUser.uid, dataUrl, hasLoc)}
                onToggleSharing={handleToggleSharing}
                onSignOut={signOutAccount}
              />
            )}
          </div>
        </aside>

        {/* Primary Interactive Map Viewport (Visible on desktop always, and on mobile when mobileTab === 'map') */}
        <main
          className={`flex-1 relative min-h-0 ${
            mobileTab === 'map' ? 'block' : 'hidden lg:block'
          }`}
        >
          <InteractiveSocialMap
            myLocation={deviceCoords}
            myUid={authUser.uid}
            activeUsers={mapVisibleUsers}
            checkIns={allVisibleCheckIns}
            selectedTarget={selectedTarget}
            onSelectTarget={handleSelectMapTarget}
          />

          {/* Compact GPS Status Notice if Browser Geolocation is Restricted */}
          {gpsWarning && (
            <div className="absolute top-4 left-4 right-20 sm:right-auto sm:max-w-sm z-20 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-3">
              <div className="text-xs text-slate-600 leading-snug">{gpsWarning}</div>
              <button
                type="button"
                onClick={() => setGpsMode('simulated')}
                className="shrink-0 min-h-[34px] px-2.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
              >
                Simulate
              </button>
            </div>
          )}

          {/* Selected Target Device Navigation Panel */}
          {selectedTarget && (
            <div className="absolute left-4 right-4 bottom-20 lg:bottom-4 lg:left-auto lg:w-88 z-30">
              <NavigationSheet
                myLocation={deviceCoords}
                target={selectedTarget}
                onClose={() => setSelectedTarget(null)}
              />
            </div>
          )}

          {/* Mobile Quick Coordinate + GPS Mode Pill-Free Bar */}
          {!selectedTarget && (
            <div className="lg:hidden absolute left-4 top-4 z-20 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl px-3 py-2 shadow-sm flex items-center gap-2 text-xs text-slate-700">
              <span className="font-mono-tabular">
                {formatCoordinates(deviceCoords.lat, deviceCoords.lng)}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setGpsMode((m) => (m === 'real_gps' ? 'simulated' : 'real_gps'))}
                className="font-medium text-blue-600"
              >
                {gpsMode === 'real_gps' ? 'GPS' : 'Sim'}
              </button>
            </div>
          )}
        </main>

        {/* Mobile Full-Screen People & Check-Ins Tab */}
        {mobileTab === 'people' && (
          <div className="lg:hidden flex-1 min-h-0 pb-16">
            <PeopleFeed
              myUid={authUser.uid}
              myLocation={deviceCoords}
              activeLocations={activeLocations}
              discoverableProfiles={discoverableProfiles}
              checkIns={allVisibleCheckIns}
              onSelectTarget={handleSelectMapTarget}
              onOpenCheckInComposer={() => setShowCheckInComposer(true)}
              onDeleteCheckIn={deleteMapCheckIn}
            />
          </div>
        )}

        {/* Mobile Full-Screen Profile & Media Tab */}
        {mobileTab === 'profile' && (
          <div className="lg:hidden flex-1 min-h-0">
            <ProfileView
              authUser={authUser}
              profile={myProfile}
              hasLiveLocation={Boolean(myLocationDoc)}
              isSharingLocation={isSharing}
              onSaveProfile={(draft, hasLoc) => saveUserProfile(authUser.uid, draft, hasLoc)}
              onUpdateAvatar={(dataUrl, hasLoc) => updateUserAvatar(authUser.uid, dataUrl, hasLoc)}
              onToggleSharing={handleToggleSharing}
              onSignOut={signOutAccount}
            />
          </div>
        )}
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Tab Bar (16 * 4 = 64px, well within 15% cap) */}
      <nav
        aria-label="Mobile primary navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-3 h-16">
          <button
            type="button"
            onClick={() => setMobileTab('map')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              mobileTab === 'map' ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <MapIcon className="w-5 h-5" />
            <span>Live Map</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('people')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              mobileTab === 'people' ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Users className="w-5 h-5" />
            <span>People ({activeLocations.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('profile')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              mobileTab === 'profile' ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <User className="w-5 h-5" />
            <span>Profile</span>
          </button>
        </div>
      </nav>

      {/* Geo-Tagged Check-In Modal */}
      <CheckInComposerModal
        isOpen={showCheckInComposer}
        currentLocation={deviceCoords}
        onSubmit={(draft) =>
          createMapCheckIn({
            uid: authUser.uid,
            authorName: myProfile?.displayName || authUser.displayName || 'Explorer',
            authorAvatar: myProfile?.avatarDataUrl || '',
            draft,
          })
        }
        onClose={() => setShowCheckInComposer(false)}
      />
    </div>
  );
}
