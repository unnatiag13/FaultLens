import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Network, ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';

export function Navbar() {
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-stone-200/80 bg-white/80 backdrop-blur-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-primary to-amber-500 flex items-center justify-center text-white group-hover:shadow-glow-primary transition-shadow">
            <Network className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold tracking-tight text-base text-stone-800">FAULT<span className="text-brand-primary">LENS</span></span>
            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-md bg-stone-100 text-stone-500 border border-stone-200">Platform</span>
          </div>
        </Link>

        {/* Center: Navigation */}
        <nav className="hidden md:flex items-center space-x-6 text-sm">
          <Link
            to="/dashboard"
            className="text-stone-500 hover:text-stone-800 transition-colors"
          >
            Platform
          </Link>
          <Link
            to="/how-it-works"
            className={`transition-colors ${
              location.pathname === '/how-it-works'
                ? 'text-brand-primary font-medium'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            How It Works
          </Link>
          <a
            href="#architecture"
            onClick={(e) => {
              if (location.pathname !== '/') return;
              e.preventDefault();
              document.getElementById('architecture')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="text-stone-500 hover:text-stone-800 transition-colors"
          >
            Architecture
          </a>
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-3">
          <Link to="/login">
            <Button variant="ghost" size="sm">
              Sign In
            </Button>
          </Link>
          <Link to="/register">
            <Button variant="primary" size="sm" icon={ArrowRight}>
              Get Started
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
