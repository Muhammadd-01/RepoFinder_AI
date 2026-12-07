import { Component } from "react";
import { RotateCw, Unplug } from "lucide-react";
import Button from "./Button";

/** Shows a friendly page instead of a blank screen when a page crashes or fails to load. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-accent/10 text-accent"><Unplug aria-hidden className="size-9" /></span>
        <h1 className="text-2xl font-semibold">This page hit a bump</h1>
        <p className="text-muted">Nothing you saved was lost. Reloading usually fixes it.</p>
        <div className="flex gap-3">
          {/* Full page loads, so a new release or a broken state starts clean. */}
          <Button size="lg" onClick={() => window.location.reload()}><RotateCw aria-hidden className="size-4" /> Reload</Button>
          <Button size="lg" variant="secondary" as="a" href="/">Go home</Button>
        </div>
      </div>
    );
  }
}
