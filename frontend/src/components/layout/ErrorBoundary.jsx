import React from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // In a real production app, log this to an error reporting service (e.g., Sentry)
    console.error("Uncaught error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    // Reset window location to root or reload
    window.location.href = '/';
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-6">
            <AlertTriangle size={32} className="text-rose-500" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight mb-2">Something went wrong</h1>
          <p className="text-slate-400 mb-8 max-w-md mx-auto">
            A critical error occurred in the application. Our team has been notified.
            Please try refreshing the page or navigating back to the dashboard.
          </p>
          
          {process.env.NODE_ENV === 'development' && this.state.error && (
            <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-lg p-4 mb-8 text-left overflow-auto">
              <p className="text-rose-400 text-sm font-mono font-semibold mb-2">{this.state.error.toString()}</p>
              <pre className="text-slate-500 text-xs font-mono whitespace-pre-wrap">
                {this.state.errorInfo?.componentStack}
              </pre>
            </div>
          )}

          <button
            onClick={this.handleReset}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg transition-colors"
          >
            <RefreshCcw size={16} /> Return to Dashboard
          </button>
        </div>
      );
    }

    return this.props.children; 
  }
}
