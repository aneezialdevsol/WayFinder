/**
 * @fileoverview User Profile Manager view for editing profile details and storing
 * device camera/gallery profile pictures directly in Firestore.
 */

import React, { useEffect, useState } from 'react';
import { Camera, Check, LogOut, ShieldCheck } from 'lucide-react';
import Avatar from './Avatar.jsx';
import MediaPickerModal from './MediaPickerModal.jsx';
import { SCHEMA_LIMITS } from '../utils/validation.js';

/**
 * Renders the user profile editor and account controls.
 * @param {object} props
 */
export default function ProfileView({
  authUser,
  profile,
  hasLiveLocation,
  isSharingLocation,
  onSaveProfile,
  onUpdateAvatar,
  onToggleSharing,
  onSignOut,
}) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [statusText, setStatusText] = useState(profile?.statusText || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [isDiscoverable, setIsDiscoverable] = useState(profile?.isDiscoverable ?? true);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setUsername(profile.username || '');
      setStatusText(profile.statusText || '');
      setBio(profile.bio || '');
      setIsDiscoverable(profile.isDiscoverable ?? true);
    }
  }, [profile]);

  async function handleSaveForm(e) {
    e.preventDefault();
    setIsSaving(true);
    setSavedNotice('');
    setErrorMsg('');
    try {
      await onSaveProfile(
        {
          displayName,
          username,
          statusText,
          bio,
          avatarDataUrl: profile?.avatarDataUrl || '',
          isDiscoverable,
        },
        hasLiveLocation
      );
      setSavedNotice('Profile synced to Firestore');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAvatarUpdate(dataUrl) {
    setErrorMsg('');
    await onUpdateAvatar(dataUrl, hasLiveLocation);
    setSavedNotice('Profile picture updated in Firestore');
  }

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="max-w-lg mx-auto space-y-5">
        {/* Profile Header & Device Media Avatar Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-4">
          <div className="relative">
            <Avatar
              src={profile?.avatarDataUrl}
              name={profile?.displayName || authUser?.displayName || 'Explorer'}
              size="xl"
              isLive={isSharingLocation}
            />
            <button
              type="button"
              onClick={() => setShowMediaPicker(true)}
              aria-label="Change profile picture from device media"
              className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md hover:bg-blue-700 transition-colors"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 text-center sm:text-left min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 truncate">
              {profile?.displayName || authUser?.displayName}
            </h2>
            <p className="text-xs text-slate-500 truncate">
              @{profile?.username || 'explorer'}
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{authUser?.email}</span>
            </p>
            <button
              type="button"
              onClick={() => setShowMediaPicker(true)}
              className="mt-3 min-h-[40px] px-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-blue-600" />
              <span>Change Photo from Camera / Library</span>
            </button>
          </div>
        </div>

        {/* Location Sharing & Privacy Controls */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">Real-Time Map Sharing</div>
              <div className="text-xs text-slate-500">
                Broadcast live GPS coordinates to active Wayfinder users
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isSharingLocation}
              onClick={() => onToggleSharing(!isSharingLocation)}
              className={`min-w-[54px] min-h-[32px] p-1 rounded-full transition-colors flex items-center ${
                isSharingLocation ? 'bg-emerald-600 justify-end' : 'bg-slate-300 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-sm" />
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">Discoverable Profile</div>
              <div className="text-xs text-slate-500">
                Allow explorers to view your name, avatar, and status
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isDiscoverable}
              onClick={() => setIsDiscoverable((prev) => !prev)}
              className={`min-w-[54px] min-h-[32px] p-1 rounded-full transition-colors flex items-center ${
                isDiscoverable ? 'bg-blue-600 justify-end' : 'bg-slate-300 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-sm" />
            </button>
          </div>
        </div>

        {/* Profile Information Form */}
        <form
          onSubmit={handleSaveForm}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">Profile Details</h3>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {savedNotice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              maxLength={SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="prof-username" className="block text-xs font-medium text-slate-700 mb-1.5">
              Handle
            </label>
            <input
              id="prof-username"
              type="text"
              maxLength={SCHEMA_LIMITS.MAX_USERNAME_LEN}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="prof-status" className="block text-xs font-medium text-slate-700 mb-1.5">
              Live Status Message
            </label>
            <input
              id="prof-status"
              type="text"
              maxLength={SCHEMA_LIMITS.MAX_STATUS_LEN}
              value={statusText}
              onChange={(e) => setStatusText(e.target.value)}
              placeholder="e.g. Cycling along the waterfront"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-700 mb-1.5">
              Bio
            </label>
            <textarea
              id="prof-bio"
              rows={2}
              maxLength={SCHEMA_LIMITS.MAX_BIO_LEN}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[46px] rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {isSaving ? 'Saving Changes...' : 'Save Profile'}
          </button>
        </form>

        {/* Privacy Footer & Sign Out */}
        <div className="flex items-center justify-between gap-3 px-1 pb-20 sm:pb-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-slate-400" />
            <span>Email kept private in owner-only Firestore storage</span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <MediaPickerModal
        isOpen={showMediaPicker}
        title="Update Profile Picture"
        squareCrop={true}
        maxDimension={360}
        onConfirm={handleAvatarUpdate}
        onClose={() => setShowMediaPicker(false)}
      />
    </div>
  );
}
