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
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen kasku-canvas-bg flex items-center justify-center p-6">
          <div className="kasku-card max-w-md w-full p-6 text-center space-y-4">
            <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
              Terjadi Gangguan Tampilan
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Aplikasi mengalami kendala sementara saat memuat data. Silakan muat ulang halaman.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-sm font-semibold"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
