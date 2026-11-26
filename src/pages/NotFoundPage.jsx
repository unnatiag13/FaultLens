import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { GitFork, ArrowLeft, Home } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-space-950 text-stone-800 flex flex-col items-center justify-center p-6 text-center space-bg">
      <div className="w-16 h-16 rounded-2xl bg-white border border-stone-200 flex items-center justify-center text-brand-primary mb-6 shadow-elevated">
        <GitFork className="w-8 h-8 rotate-90" />
      </div>

      <h1 className="text-4xl font-extrabold text-stone-900 tracking-tight">404</h1>
      <h2 className="text-lg font-semibold text-stone-700 mt-2">Node / Route Not Discovered</h2>
      <p className="text-xs text-stone-500 max-w-sm mt-1 mb-6 font-mono">
        The requested URL was not found in the FaultLens route table or dependency mesh.
      </p>

      <div className="flex items-center gap-3">
        <Link to="/dashboard">
          <Button variant="primary" size="md" icon={Home}>
            Return to Dashboard
          </Button>
        </Link>
        <Link to="/">
          <Button variant="outline" size="md" icon={ArrowLeft}>
            Home Page
          </Button>
        </Link>
      </div>
    </div>
  );
}
