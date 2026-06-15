import { Component, type ErrorInfo, type ReactNode } from "react";

/** `resetKey` clears a caught error when it changes (e.g. the route path) so navigating
 *  away from a broken page recovers without a full reload. */
type Props = { children: ReactNode; resetKey?: string | number };

type State = { hasError: boolean; resetKey?: string | number };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (props.resetKey !== state.resetKey) {
      return { hasError: false, resetKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AppErrorBoundary:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
          <h1 className="text-xl font-semibold text-foreground">Something went wrong</h1>
          <p className="max-w-md text-sm text-muted-foreground">
            Try again, or reload the page if the problem continues.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground"
              onClick={() => this.setState({ hasError: false })}
            >
              Try again
            </button>
            <button
              type="button"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
