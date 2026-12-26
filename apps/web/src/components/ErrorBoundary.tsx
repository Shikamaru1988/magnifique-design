import { Component, type ErrorInfo, type ReactNode } from 'react';
import { BrandLogo } from './BrandLogo.tsx';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Application error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--md-canvas)] px-6 py-12">
          <div className="max-w-lg w-full border border-[var(--md-border-subtle)] bg-[var(--md-surface)] rounded-xl p-8">
            <BrandLogo variant="horizontal" className="h-11 min-w-[160px] w-auto mb-5" />
            <h1 className="sr-only">MAGNIFIQUE DESIGN</h1>
            <p className="text-sm text-[var(--md-muted)] mb-6">
              Une erreur technique est survenue lors de l’affichage de cette vue.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-4 py-2.5 text-sm font-medium bg-[var(--md-accent-cta)] text-white rounded-lg hover:opacity-90 transition-colors"
            >
              Revenir à l’accueil
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
