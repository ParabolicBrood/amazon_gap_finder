import React, { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  name?: string;
  fallback?: React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  onReset?: () => void;
}

export interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ errorInfo });
    console.error(`[ErrorBoundary:${this.props.name || 'Global'}] Unhandled exception:`, error, errorInfo);

    if (this.props.onError) {
      try {
        this.props.onError(error, errorInfo);
      } catch (e) {
        console.error("Error boundary telemetry hook failed:", e);
      }
    }
  }

  private handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public override render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const moduleName = this.props.name || "Module";

      return (
        <div className="p-6 bg-white dark:bg-slate-900 border-2 border-rose-400 dark:border-rose-800 rounded-3xl shadow-[4px_4px_0px_0px_rgba(225,29,72,0.4)] dark:shadow-none space-y-4 my-4">
          <div className="flex items-start gap-3 text-rose-600 dark:text-rose-400">
            <div className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 shrink-0">
              <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                {moduleName} Exception Caught
              </h3>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 leading-relaxed">
                An unexpected render error occurred inside <strong>{moduleName}</strong>. The rest of the application remains fully functional.
              </p>
            </div>
          </div>

          {this.state.error && (
            <div className="p-3.5 bg-slate-900 text-rose-300 font-mono text-xs rounded-2xl border border-slate-800 overflow-x-auto max-h-36">
              <div className="font-bold text-white mb-1">{this.state.error.name}: {this.state.error.message}</div>
              {this.state.error.stack && (
                <pre className="text-[10px] text-slate-400 leading-normal whitespace-pre-wrap">
                  {this.state.error.stack.split("\n").slice(0, 4).join("\n")}
                </pre>
              )}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={this.handleReset}
              className="px-4 py-2 bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl border-2 border-slate-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset View</span>
            </button>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Clicking &quot;Reset View&quot; will attempt to re-render this module.
            </span>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
