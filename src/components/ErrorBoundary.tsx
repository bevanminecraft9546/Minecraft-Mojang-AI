import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : "Something went wrong.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen flex items-center justify-center bg-[#141619] text-[#ECEFED] p-6 text-center">
          <div className="max-w-md rounded-2xl border border-[#2B342E] bg-[#191D21] p-6 space-y-4 shadow-xl">
            <h1 className="bedrock-wordmark bedrock-wordmark-on-dark text-[18px]" data-text="MINECRAFT MOJANG AI">
              MINECRAFT MOJANG AI
            </h1>
            <p className="text-xs text-[#9EB0A3] leading-relaxed">
              {this.state.message || "The page hit a temporary error."}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#3C8527] hover:bg-[#469B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
