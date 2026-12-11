import { Alert, AlertDescription, AlertTitle } from "@oakestra/ui";
import { OctagonAlertIcon } from "lucide-react";
import { Component, type ReactNode } from "react";

interface Props {
  /** The SLA being drawn; a new one gets another try. */
  resetKey: unknown;
  children: ReactNode;
}

interface State {
  failedFor: unknown;
  failed: boolean;
}

// The Visual view reads hand-edited JSON that only has to parse, so a field with the wrong type
// (say "environment": "A=1") can throw while rendering. Without this boundary that unmounts the
// whole playground and the conversation with it.
export class VisualBoundary extends Component<Props, State> {
  override state: State = { failedFor: undefined, failed: false };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (state.failed && state.failedFor === undefined) return { failedFor: props.resetKey };
    if (state.failed && state.failedFor !== props.resetKey) return { failed: false, failedFor: undefined };
    return null;
  }

  override render() {
    if (this.state.failed) {
      return (
        <Alert variant="destructive" role="status">
          <OctagonAlertIcon aria-hidden />
          <AlertTitle>Could not draw the SLA</AlertTitle>
          <AlertDescription>Some fields have an unexpected shape. Fix them in the Code view.</AlertDescription>
        </Alert>
      );
    }
    return this.props.children;
  }
}
