"use client";

import { Component } from "react";

// Last-resort guard around the results section: a render throw shows a
// recoverable message instead of blanking the whole screen.
export default class ResultsBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.error("results render failed:", err);
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="results">
          <p style={{ color: "var(--red)" }}>
            Something went wrong showing that reading. Please scan again.
          </p>
          <button
            className="btn ghost"
            onClick={() => window.location.reload()}
          >
            Start over
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
