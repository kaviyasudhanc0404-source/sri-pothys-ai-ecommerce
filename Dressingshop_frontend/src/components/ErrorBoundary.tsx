import { Component, type ErrorInfo, type ReactNode } from "react";

const RELOAD_FLAG = "chunk-reload-at";

/** After a redeploy, tabs still running the old build request page files that no longer exist. */
const isStaleBuildError = (error: Error) => /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(error.message);

/** Shows a recovery screen instead of a blank page if anything below it throws. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App crashed:", error, info.componentStack);
    if (isStaleBuildError(error)) {
      // Reload once to pick up the new build; the timestamp stops a reload loop.
      const last = Number(sessionStorage.getItem(RELOAD_FLAG) || 0);
      if (Date.now() - last > 30_000) {
        sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
        window.location.reload();
      }
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-svh items-center justify-center bg-background px-6 text-center text-foreground">
        <div className="max-w-md">
          <p className="kicker">Something went wrong</p>
          <h1 className="mt-3 text-5xl leading-none">
            Let's try that <span className="italic text-sheen">again</span>
          </h1>
          <p className="mt-4 text-sm text-muted-foreground">The page hit an unexpected error. Reloading usually fixes it — your bag and account are safe.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button onClick={() => window.location.reload()} className="btn-primary">
              Reload page
            </button>
            <a href="/" className="btn-outline">
              Go to home
            </a>
          </div>
        </div>
      </div>
    );
  }
}
