import { Component, type ReactNode, type ErrorInfo } from 'react';
import { RefreshCw, AlertTriangle, AlertCircle } from 'lucide-react';
import { ErrorReportModal } from '@/components/molecules/ErrorReportModal';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  showReportModal: boolean;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    showReportModal: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, showReportModal: false };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public componentDidMount() {
    window.addEventListener('keydown', this.handleKeyDown);
  }

  public componentWillUnmount() {
    window.removeEventListener('keydown', this.handleKeyDown);
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (
      this.state.hasError &&
      !this.state.showReportModal &&
      (event.key === 'Enter' || event.keyCode === 13)
    ) {
      this.handleReload();
    }
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message || this.state.error?.toString() || 'Unknown Application Error';
      const stack = this.state.error?.stack || '';

      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-gray-950 p-6 font-sans text-gray-200">
          <div className="w-full max-w-md rounded-2xl border border-gray-800 bg-gray-900/90 p-8 text-center shadow-2xl backdrop-blur-xl">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-500 shadow-lg shadow-red-500/10">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <h1 className="mb-2 text-2xl font-bold text-white">
              Something went wrong
            </h1>
            <p className="mb-6 text-sm text-gray-400">
              We're sorry, but an unexpected error occurred. You can reload or report this issue to the admin.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                onClick={this.handleReload}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 active:scale-95"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Reload App</span>
              </button>

              <button
                onClick={() => this.setState({ showReportModal: true })}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-3 text-sm font-semibold text-red-400 transition-all hover:bg-red-500/20 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-500/40 active:scale-95"
              >
                <AlertCircle className="h-4 w-4" />
                <span>Report Error</span>
              </button>
            </div>

            {process.env.NODE_ENV === 'development' && this.state.error && (
              <div className="mt-6 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-gray-800 bg-black/60 p-4 text-left font-mono text-xs text-red-400">
                {stack || errorMessage}
              </div>
            )}
          </div>

          <ErrorReportModal
            isOpen={this.state.showReportModal}
            onClose={() => this.setState({ showReportModal: false })}
            defaultError={`Uncaught Error: ${errorMessage}\n${stack}`}
            mediaInfo={{
              title: 'Application Crash / UI Error',
              type: 'App Lifecycle',
            }}
          />
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
