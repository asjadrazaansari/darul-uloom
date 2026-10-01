import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode; resetKey?: string };
type State = { error: Error | null };

/**
 * Catches any error thrown while rendering, so one broken component never turns the whole site white.
 * The user sees a calm message; the technical detail goes only to the console.
 * `resetKey` (e.g. the current page) clears the error automatically when it changes.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ui error]", error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-[60vh] place-items-center bg-cream px-6 py-24 text-center">
        <div className="max-w-md border border-line bg-paper p-8">
          <p className="text-[11px] uppercase tracking-[0.28em] text-sage">Something went wrong</p>
          <h2 className="mt-3 font-display text-3xl text-ink">This page could not be shown</h2>
          <p className="mt-3 text-sm leading-7 text-muted">
            Sorry for the trouble. Nothing you entered has been lost on the server. Please try again, or reload the page.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => this.setState({ error: null })}
              className="bg-sage px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-paper transition hover:bg-sage-deep"
            >
              Try again
            </button>
            <button
              onClick={() => window.location.reload()}
              className="border border-line px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-muted transition hover:border-gold"
            >
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
