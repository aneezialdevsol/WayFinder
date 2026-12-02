/**
 * @fileoverview Root React ErrorBoundary capturing Firestore permission errors and runtime crashes.
 * Surfaces readable recovery instructions without exposing raw stack traces to end users.
 */

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Wayfinder ErrorBoundary caught error:', error, errorInfo);
  }

  handleReset() {
    this.setState({ hasError: false, errorMessage: '' });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let parsedDetails = null;
    try {
      parsedDetails = JSON.parse(this.state.errorMessage);
    } catch {
      parsedDetails = null;
    }

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 mb-4">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">Something interrupted the map</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {parsedDetails?.operationType
              ? `Could not complete ${parsedDetails.operationType} on ${parsedDetails.path || 'Firestore'}. Please verify your session and try again.`
              : this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-5 w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reload View</span>
          </button>
        </div>
      </div>
    );
  }
}
