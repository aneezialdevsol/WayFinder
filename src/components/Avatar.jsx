/**
 * @fileoverview Resilient Avatar component implementing the Zero-Broken-Image Policy.
 * Renders profile pictures stored in Firestore with automatic monogram fallback on missing/failed loads.
 */

import React, { useState } from 'react';

const SIZE_CLASSES = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-xl',
};

/**
 * Extracts up to two uppercase initials from a user's display name.
 * @param {string} name
 * @returns {string}
 */
function getInitials(name) {
  const parts = String(name || 'W')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Renders a user avatar image with graceful fallback and optional live-sharing ring.
 * @param {object} props
 */
export default function Avatar({
  src = '',
  name = 'Explorer',
  size = 'md',
  isLive = false,
  className = '',
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const showImage = Boolean(src) && !imgFailed;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden bg-slate-200 text-slate-700 font-semibold select-none ${sizeClass} ${
        isLive ? 'ring-2 ring-emerald-600 ring-offset-2 ring-offset-white' : 'border border-slate-200'
      } ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={`${name} profile`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span aria-label={`${name} initials`}>{getInitials(name)}</span>
      )}
    </div>
  );
}
