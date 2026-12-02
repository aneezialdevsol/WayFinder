/**
 * @fileoverview Modal composer for creating geo-tagged media check-ins at the user's current coordinates.
 * Integrates with MediaPickerModal for device camera capture or gallery selection.
 */

import React, { useState } from 'react';
import { Camera, MapPin, X } from 'lucide-react';
import MediaPickerModal from './MediaPickerModal.jsx';
import { formatCoordinates } from '../utils/geoMath.js';
import { SCHEMA_LIMITS } from '../utils/validation.js';

/**
 * Allows users to attach a device photo, place title, and caption to their live coordinates.
 * @param {object} props
 */
export default function CheckInComposerModal({ isOpen, currentLocation, onSubmit, onClose }) {
  const [placeLabel, setPlaceLabel] = useState('');
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) {
    return null;
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (!placeLabel.trim()) {
      setErrorMsg('Please enter a place name.');
      return;
    }
    if (!caption.trim()) {
      setErrorMsg('Please enter a short note or caption.');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    try {
      await onSubmit({
        placeLabel: placeLabel.trim(),
        caption: caption.trim(),
        photoDataUrl,
        visibility,
        lat: currentLocation?.lat ?? 37.7955,
        lng: currentLocation?.lng ?? -122.3937,
      });
      setPlaceLabel('');
      setCaption('');
      setPhotoDataUrl('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save check-in.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-sm p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="New Map Check-In"
      >
        <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Share Map Check-In</h2>
              <p className="text-xs text-slate-500 font-mono-tabular flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-blue-600" />
                <span>
                  {formatCoordinates(
                    currentLocation?.lat ?? 37.7955,
                    currentLocation?.lng ?? -122.3937
                  )}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close check-in composer"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div>
              <label htmlFor="checkin-place" className="block text-xs font-medium text-slate-700 mb-1.5">
                Place Name
              </label>
              <input
                id="checkin-place"
                type="text"
                maxLength={SCHEMA_LIMITS.MAX_PLACE_LABEL_LEN}
                value={placeLabel}
                onChange={(e) => setPlaceLabel(e.target.value)}
                placeholder="e.g. Ferry Building Plaza"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="checkin-caption" className="block text-xs font-medium text-slate-700 mb-1.5">
                Caption
              </label>
              <textarea
                id="checkin-caption"
                rows={3}
                maxLength={SCHEMA_LIMITS.MAX_CAPTION_LEN}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="What is happening at this spot?"
                className="w-full p-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
              />
            </div>

            {/* Device Media Attachment */}
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Device Photo (Optional)
              </span>
              {photoDataUrl ? (
                <div className="relative w-full h-40 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={photoDataUrl}
                    alt="Check-in attachment"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl('')}
                    className="absolute top-2 right-2 min-h-[36px] px-3 rounded-lg bg-slate-900/80 text-white text-xs font-medium hover:bg-slate-900"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowMediaPicker(true)}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <Camera className="w-4 h-4 text-blue-600" />
                  <span>Attach from Camera or Library</span>
                </button>
              )}
            </div>

            {/* Visibility Toggle */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                  visibility === 'public'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Public Map Pin
              </button>
              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                  visibility === 'private'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Only Me
              </button>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full min-h-[48px] rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {isSaving ? 'Publishing Pin...' : 'Publish Map Check-In'}
            </button>
          </form>
        </div>
      </div>

      <MediaPickerModal
        isOpen={showMediaPicker}
        title="Attach Check-In Photo"
        squareCrop={false}
        maxDimension={720}
        onConfirm={(dataUrl) => setPhotoDataUrl(dataUrl)}
        onClose={() => setShowMediaPicker(false)}
      />
    </>
  );
}
