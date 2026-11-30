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
      message: error?.message || 'Unexpected application error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF8F1] text-[#0F223A] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#D7CFC0] rounded-2xl p-6 space-y-4">
            <h1 className="text-xl font-bold text-[#0F223A]">Vaani Vantena paused safely</h1>
            <p className="text-sm text-[#354B63]">
              A cloud or screen issue interrupted this session. Your travellers can restart immediately below.
            </p>
            <p className="text-xs font-mono bg-[#F2ECE0] p-3 rounded-lg break-words text-[#0F223A]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-[#0D6E6E] text-white font-semibold hover:bg-[#0A5858] transition-colors"
            >
              Restart Vaani Vantena
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
