import { Component, type ReactNode } from "react";
import { Button, TextAction } from "../ui";

interface Labels {
  title: string;
  retry: string;
  restart: string;
}

interface Props {
  labels: Labels;
  /** Leaves the broken screen for a safe one (the start), after the boundary resets. */
  onRestart(): void;
  children: ReactNode;
}

/**
 * Catches a render error in a screen, so the window shows what happened and a way on
 * instead of going black. Files are never touched by rendering, so retrying is safe.
 */
export class Crash extends Component<Props, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error) {
    console.error(error);
    window.shooty.logError(`${error.name}: ${error.message}\n${error.stack ?? ""}`);
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const { labels, onRestart } = this.props;
    return (
      <div className="empty crash" role="alert">
        <h1 className="display">{labels.title}</h1>
        <code className="meta crash-detail">{error.message}</code>
        <div className="crash-actions">
          <Button variant="primary" onClick={() => this.setState({ error: null })}>
            {labels.retry}
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </Button>
          <TextAction
            onClick={() => {
              this.setState({ error: null });
              onRestart();
            }}
          >
            {labels.restart} ›
          </TextAction>
        </div>
      </div>
    );
  }
}
