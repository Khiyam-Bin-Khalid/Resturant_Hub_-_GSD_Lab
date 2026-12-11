import { Component } from 'react';
import { TriangleAlert } from 'lucide-react';

/**
 * Catches render errors so a single broken page never blanks the whole app.
 * Pass `resetKey` (e.g. the pathname) to clear the error when the user navigates.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[Restaurant HUB] UI error:', error, info?.componentStack);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className={this.props.fullScreen ? 'grid min-h-full place-items-center bg-ink-950 p-6' : 'py-10'}>
        <div className="max-w-[560px] rounded-2xl border border-line bg-ink-800 p-7">
          <TriangleAlert className="size-6 text-brand-400" />
          <h2 className="mt-4 text-[22px] font-semibold text-cream">This screen couldn’t be displayed.</h2>
          <p className="mt-3 text-[14px] leading-relaxed text-muted">
            Something unexpected happened while rendering this page. Your data is safe. Try again, or go back to the overview.
          </p>
          <p className="mt-3 break-words rounded-lg bg-ink-900 px-3 py-2 font-mono text-[12px] text-faint">
            {String(this.state.error?.message || this.state.error)}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => this.setState({ error: null })}
              className="h-11 rounded-lg bg-brand-500 px-5 text-[15px] font-medium text-on-brand hover:bg-brand-400"
            >
              Try again
            </button>
            <a href="/" className="grid h-11 place-items-center rounded-lg bg-ink-700 px-5 text-[15px] text-cream ring-1 ring-inset ring-line hover:bg-ink-600">
              Go to overview
            </a>
          </div>
        </div>
      </div>
    );
  }
}
