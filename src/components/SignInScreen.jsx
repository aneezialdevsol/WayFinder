/**
 * @fileoverview Clean daylight-first Sign-In view for Wayfinder Social Map.
 */

import React, { useState } from 'react';
import { Camera, Compass, MapPin, Navigation } from 'lucide-react';

/**
 * Renders the welcome and Google Sign-In screen.
 * @param {object} props
 * @param {() => Promise<void>} props.onSignIn
 */
export default function SignInScreen({ onSignIn }) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSignInClick() {
    setIsLoading(true);
    setErrorMsg('');
    try {
      await onSignIn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in was canceled or blocked.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-6 py-12">
      <div className="w-full max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        {/* Left: Product Proposition */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 text-blue-600 font-semibold text-sm">
            <Compass className="w-5 h-5" />
            <span>Wayfinder</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
            Real-time social mapping and navigation built for explorers.
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-lg">
            Share live GPS coordinates with your circle, capture geo-tagged media check-ins from your device camera, and launch instant turn-by-turn navigation.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">Live Firestore Location Sync</div>
                <div className="text-xs text-slate-500">Opt-in real-time GPS pins with compass heading</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shrink-0">
                <Camera className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">Device Camera & Photo Library</div>
                <div className="text-xs text-slate-500">Store compressed profile avatars and map check-ins</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shrink-0">
                <Navigation className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">Direct Device Navigation</div>
                <div className="text-xs text-slate-500">Live distance, bearing, ETA, and turn-by-turn handoff</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Sign-In Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Sign in to Wayfinder</h2>
            <p className="mt-1 text-sm text-slate-500">
              Use your Google account to sync your profile and live map coordinates securely.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={handleSignInClick}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <span>{isLoading ? 'Connecting...' : 'Continue with Google'}</span>
          </button>

          <p className="text-xs text-slate-500 leading-relaxed">
            Location sharing and profile visibility are opt-in and can be paused anytime from your profile tab.
          </p>
        </div>
      </div>
    </div>
  );
}
