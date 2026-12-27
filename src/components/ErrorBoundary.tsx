import React, { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let friendly = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        friendly = parsed.error.includes('Missing or insufficient permissions')
          ? 'Cloud access denied. Verify your owner Google account in Record App and try again.'
          : parsed.error;
      }
    } catch {
      // Keep original message
    }
    return { hasError: true, message: friendly };
  }

  public componentDidCatch(error: Error) {
    console.error('Application error caught by ErrorBoundary:', error);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-6 py-12 bg-[#050508] text-white">
          <div className="max-w-md w-full liquid-glass rounded-[2rem] p-8 border border-white/15 text-center flex flex-col items-center gap-4">
            <div className="size-14 rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl text-rose-300">error</span>
            </div>
            <h2 className="text-xl font-black uppercase tracking-tight">Something Went Wrong</h2>
            <p className="text-xs text-white/60 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 px-6 py-3 rounded-xl bg-white text-black font-black text-xs uppercase tracking-[0.2em] hover:bg-ios-cyan transition-colors"
            >
              Reload Store
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
