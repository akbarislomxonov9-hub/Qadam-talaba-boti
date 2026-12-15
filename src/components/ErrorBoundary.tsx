import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Kutilmagan xatolik yuz berdi",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen liquid-canvas flex items-center justify-center p-6">
          <div className="liquid-glass rounded-3xl p-8 max-w-md w-full text-center space-y-4">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Ilovada xatolik yuz berdi
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="liquid-glass-azure text-white text-sm font-medium px-5 py-2.5 rounded-2xl cursor-pointer"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
