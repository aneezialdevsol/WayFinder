/**
 * @fileoverview Device Media Picker Modal supporting live camera capture (getUserMedia)
 * and device photo library upload (<input type="file">), with real-time canvas compression.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Image as ImageIcon, RefreshCw, X } from 'lucide-react';
import { captureCameraSnapshot, compressImageFile } from '../utils/mediaProcessor.js';

/**
 * Allows the user to take a photo with the device camera or pick an existing image from device storage.
 * @param {object} props
 * @param {boolean} props.isOpen
 * @param {string} [props.title='Update Photo']
 * @param {boolean} [props.squareCrop=true]
 * @param {number} [props.maxDimension=440]
 * @param {(dataUrl: string) => Promise<void>|void} props.onConfirm
 * @param {() => void} props.onClose
 */
export default function MediaPickerModal({
  isOpen,
  title = 'Update Photo',
  squareCrop = true,
  maxDimension = 440,
  onConfirm,
  onClose,
}) {
  const [mode, setMode] = useState('library'); // 'library' | 'camera'
  const [previewUrl, setPreviewUrl] = useState('');
  const [facingMode, setFacingMode] = useState('user');
  const [cameraReady, setCameraReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  /** Stops any active MediaStream tracks cleanly when closing or switching tabs. */
  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      setPreviewUrl('');
      setErrorMsg('');
      setMode('library');
      return;
    }

    if (mode !== 'camera') {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    async function startCamera() {
      setErrorMsg('');
      setCameraReady(false);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg('Live camera capture is unavailable in this browser. Use Photo Library instead.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }
      } catch (err) {
        setErrorMsg(
          err?.message
            ? `Camera permission unavailable (${err.message}). Choose a photo from your device library.`
            : 'Could not access device camera. Choose a photo from your device library.'
        );
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [isOpen, mode, facingMode]);

  if (!isOpen) {
    return null;
  }

  async function handleFileSelection(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMsg('');
    setIsProcessing(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension,
        squareCrop,
        maxLength: squareCrop ? 260000 : 320000,
      });
      setPreviewUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleCaptureSnapshot() {
    setErrorMsg('');
    try {
      const compressed = captureCameraSnapshot(videoRef.current, {
        maxDimension,
        squareCrop,
        maxLength: squareCrop ? 260000 : 320000,
      });
      setPreviewUrl(compressed);
      stopCameraStream();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to capture camera frame.');
    }
  }

  async function handleConfirmSave() {
    if (!previewUrl) return;
    setIsProcessing(true);
    setErrorMsg('');
    try {
      await onConfirm(previewUrl);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save photo.');
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close media picker"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setPreviewUrl('');
                setMode('library');
              }}
              className={`min-h-[40px] flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'library'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Photo Library</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewUrl('');
                setMode('camera');
              }}
              className={`min-h-[40px] flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'camera'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Device Camera</span>
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {previewUrl ? (
            <div className="space-y-3">
              <div
                className={`relative mx-auto overflow-hidden bg-slate-100 border border-slate-200 ${
                  squareCrop ? 'w-56 h-56 rounded-full' : 'w-full h-56 rounded-xl'
                }`}
              >
                <img
                  src={previewUrl}
                  alt="Selected media preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-center text-xs text-slate-500 font-mono-tabular">
                Compressed for Firestore · {(previewUrl.length / 1024).toFixed(1)} KB
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewUrl('')}
                  className="min-h-[44px] rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Retake
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleConfirmSave}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>{isProcessing ? 'Saving...' : 'Use Photo'}</span>
                </button>
              </div>
            </div>
          ) : mode === 'library' ? (
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelection}
                className="hidden"
              />
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[168px] rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 hover:border-blue-400 transition-colors flex flex-col items-center justify-center gap-2 p-6 text-center"
              >
                <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-sm">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <span className="text-sm font-semibold text-slate-900">
                  {isProcessing ? 'Compressing photo...' : 'Choose from Device Media'}
                </span>
                <span className="text-xs text-slate-500">
                  JPEG, PNG, or WebP · Automatically resized for fast sync
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative w-full h-64 rounded-2xl bg-slate-900 overflow-hidden border border-slate-200">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {!cameraReady && !errorMsg && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-300">
                    Starting camera...
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))
                  }
                  className="min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Flip</span>
                </button>
                <button
                  type="button"
                  disabled={!cameraReady}
                  onClick={handleCaptureSnapshot}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Photo</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
