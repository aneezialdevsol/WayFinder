/**
 * @fileoverview Device media acquisition and HTML5 Canvas compression utilities.
 * Resizes and compresses camera snapshots or gallery photos into compact JPEG Data URLs
 * so user profile avatars and check-in photos store safely inside Firestore documents.
 */

/**
 * Compresses an HTMLImageElement or HTMLVideoElement onto an offscreen canvas.
 * Automatically scales down while preserving aspect ratio (or center-cropping square for avatars)
 * and lowers JPEG quality if needed until the Data URL fits under maxLength.
 *
 * @param {HTMLImageElement|HTMLVideoElement} sourceEl
 * @param {number} sourceWidth
 * @param {number} sourceHeight
 * @param {object} [options]
 * @param {number} [options.maxDimension=512]
 * @param {boolean} [options.squareCrop=false]
 * @param {number} [options.maxLength=260000]
 * @returns {string} Compressed JPEG data URL.
 */
function renderCompressedCanvas(sourceEl, sourceWidth, sourceHeight, options = {}) {
  const {
    maxDimension = 512,
    squareCrop = false,
    maxLength = 260000,
  } = options;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas 2D context for media compression.');
  }

  let sx = 0;
  let sy = 0;
  let sw = sourceWidth;
  let sh = sourceHeight;
  let targetW = sourceWidth;
  let targetH = sourceHeight;

  if (squareCrop) {
    const side = Math.min(sourceWidth, sourceHeight);
    sx = Math.floor((sourceWidth - side) / 2);
    sy = Math.floor((sourceHeight - side) / 2);
    sw = side;
    sh = side;
    targetW = Math.min(maxDimension, side);
    targetH = targetW;
  } else {
    const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
    targetW = Math.max(1, Math.round(sourceWidth * scale));
    targetH = Math.max(1, Math.round(sourceHeight * scale));
  }

  canvas.width = targetW;
  canvas.height = targetH;
  ctx.drawImage(sourceEl, sx, sy, sw, sh, 0, 0, targetW, targetH);

  let quality = 0.84;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  while (dataUrl.length > maxLength && quality > 0.35) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > maxLength) {
    throw new Error('Image is still too large after compression. Please select a smaller photo.');
  }

  return dataUrl;
}

/**
 * Reads an image File selected from the device media gallery / file picker and compresses it.
 *
 * @param {File} file
 * @param {object} [options]
 * @returns {Promise<string>} Compressed JPEG data URL.
 */
export function compressImageFile(file, options = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPEG, PNG, or WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image from device storage.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
      img.onload = () => {
        try {
          const result = renderCompressedCanvas(img, img.naturalWidth, img.naturalHeight, options);
          resolve(result);
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Captures a still frame from an active device camera <video> element and compresses it.
 *
 * @param {HTMLVideoElement} videoElement
 * @param {object} [options]
 * @returns {string} Compressed JPEG data URL.
 */
export function captureCameraSnapshot(videoElement, options = {}) {
  if (!videoElement || !videoElement.videoWidth || !videoElement.videoHeight) {
    throw new Error('Camera feed is not ready yet.');
  }
  return renderCompressedCanvas(
    videoElement,
    videoElement.videoWidth,
    videoElement.videoHeight,
    options
  );
}
