'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export function CinematicBackgrounds() {
  const pathname = usePathname();
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Determine what background to show based on pathname
  let bgContent = null;

  if (pathname === '/app') {
    // ------------------------------------------------------------
    // /app — STORE ANALYZER (Scanning Environment)
    // ------------------------------------------------------------
    bgContent = (
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 opacity-[0.035] grid-hairlines" />
        
        {/* Slow moving scanning line */}
        <div
          className="absolute left-0 w-full h-px bg-gradient-to-r from-transparent via-ember/40 to-transparent shadow-[0_0_15px_rgb(var(--ember-rgb)_/_0.5)]"
          style={{
            top: 0,
            animation: reduced ? 'none' : 'scanningLine 10s linear infinite',
          }}
        />

        {/* Technical text markers in the corners */}
        <div className="absolute top-24 left-6 font-mono text-[9px] tracking-wider text-ember-bright opacity-[0.06] select-none uppercase">
          [SCAN_ENGINE_ACTIVE: 24/7]
        </div>
        <div className="absolute top-24 right-6 font-mono text-[9px] tracking-wider text-bone-mute opacity-[0.06] select-none uppercase">
          [LOC_PORT: 0x7FFF]
        </div>
        <div className="absolute bottom-10 left-6 font-mono text-[9px] tracking-wider text-bone-mute opacity-[0.06] select-none uppercase">
          [METRIC_STREAM_CONNECTED]
        </div>
        <div className="absolute bottom-10 right-6 font-mono text-[9px] tracking-wider text-ember-bright opacity-[0.06] select-none uppercase">
          [REVSENTRY_OS: V4.8.0]
        </div>

        {/* Floating faint geometry (horizontal/vertical lines intersecting) */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.03]" xmlns="http://www.w3.org/2000/svg">
          <line x1="15%" y1="0" x2="15%" y2="100%" stroke="currentColor" strokeWidth="1" />
          <line x1="85%" y1="0" x2="85%" y2="100%" stroke="currentColor" strokeWidth="1" />
          <line x1="0" y1="30%" x2="100%" y2="30%" stroke="currentColor" strokeWidth="1" />
          <line x1="0" y1="70%" x2="100%" y2="70%" stroke="currentColor" strokeWidth="1" />
          <rect x="12%" y="28%" width="6%" height="4%" fill="none" stroke="currentColor" strokeWidth="1" />
          <rect x="82%" y="68%" width="6%" height="4%" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>

        <style jsx global>{`
          @keyframes scanningLine {
            0% { transform: translateY(-20px); opacity: 0; }
            5% { opacity: 0.2; }
            95% { opacity: 0.2; }
            100% { transform: translateY(105vh); opacity: 0; }
          }
        `}</style>
      </div>
    );
  } else if (pathname === '/alerts') {
    // ------------------------------------------------------------
    // /alerts — DATA / NETWORK
    // ------------------------------------------------------------
    bgContent = (
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 opacity-[0.02] grid-hairlines" />
        
        {/* Slow connected nodes network */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.09]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="alert-node-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgb(var(--ember-rgb))" stopOpacity="0.4" />
              <stop offset="100%" stopColor="rgb(var(--ember-rgb))" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Connected lines */}
          <path
            d="M 120,250 L 320,150 L 520,300 L 720,200 L 920,350 L 1120,250"
            fill="none"
            stroke="rgb(var(--ember-rgb) / 0.25)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
            style={{
              animation: reduced ? 'none' : 'dashFlow 35s linear infinite',
            }}
          />
          <path
            d="M 220,500 L 420,400 L 620,550 L 820,450 L 1020,600"
            fill="none"
            stroke="rgb(var(--ember-rgb) / 0.18)"
            strokeWidth="1.2"
            strokeDasharray="5 5"
            style={{
              animation: reduced ? 'none' : 'dashFlow 28s linear infinite',
            }}
          />

          <line x1="320" y1="150" x2="420" y2="400" stroke="rgb(var(--ember-rgb) / 0.15)" strokeWidth="1" />
          <line x1="520" y1="300" x2="620" y2="550" stroke="rgb(var(--ember-rgb) / 0.15)" strokeWidth="1" />
          <line x1="720" y1="200" x2="820" y2="450" stroke="rgb(var(--ember-rgb) / 0.15)" strokeWidth="1" />
          <line x1="920" y1="350" x2="1020" y2="600" stroke="rgb(var(--ember-rgb) / 0.15)" strokeWidth="1" />

          {/* Nodes */}
          <circle cx="120" cy="250" r="3.5" fill="rgb(var(--ember-bright-rgb))" />
          <circle cx="320" cy="150" r="5" fill="rgb(var(--ember-rgb))" className="animate-pulse" style={{ animationDuration: '3s' }} />
          <circle cx="520" cy="300" r="4" fill="rgb(var(--ember-bright-rgb))" />
          <circle cx="720" cy="200" r="5.5" fill="rgb(var(--ember-rgb))" className="animate-pulse" style={{ animationDuration: '4s' }} />
          <circle cx="920" cy="350" r="4" fill="rgb(var(--ember-bright-rgb))" />
          <circle cx="1120" cy="250" r="3.5" fill="rgb(var(--ember-bright-rgb))" />

          <circle cx="220" cy="500" r="4.5" fill="rgb(var(--ember-rgb))" />
          <circle cx="420" cy="400" r="3.5" fill="rgb(var(--ember-bright-rgb))" />
          <circle cx="620" cy="550" r="4.5" fill="rgb(var(--ember-rgb))" className="animate-pulse" style={{ animationDuration: '3.5s' }} />
          <circle cx="820" cy="450" r="3.5" fill="rgb(var(--ember-bright-rgb))" />
          <circle cx="1020" cy="600" r="4" fill="rgb(var(--ember-rgb))" />

          {/* Node Glows */}
          <circle cx="320" cy="150" r="25" fill="url(#alert-node-glow)" />
          <circle cx="720" cy="200" r="30" fill="url(#alert-node-glow)" />
        </svg>

        <style jsx global>{`
          @keyframes dashFlow {
            to {
              stroke-dashoffset: -1000;
            }
          }
        `}</style>
      </div>
    );
  } else if (pathname === '/how-it-works') {
    // ------------------------------------------------------------
    // /how-it-works — CONVERSION
    // ------------------------------------------------------------
    bgContent = (
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 opacity-[0.02] grid-hairlines" />
        
        {/* Background customer journey paths */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.06]" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M -100,300 Q 200,100 500,400 T 1100,200 T 1700,500"
            fill="none"
            stroke="rgb(var(--ember-rgb) / 0.2)"
            strokeWidth="2"
            strokeDasharray="8 8"
            style={{
              animation: reduced ? 'none' : 'dashFlow 40s linear infinite',
            }}
          />
          <path
            d="M -50,450 Q 300,600 700,300 T 1500,400"
            fill="none"
            stroke="rgb(var(--ember-rgb) / 0.15)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
            style={{
              animation: reduced ? 'none' : 'dashFlow 30s linear infinite',
            }}
          />
        </svg>
      </div>
    );
  } else if (pathname === '/pricing') {
    // ------------------------------------------------------------
    // /pricing — PRODUCT
    // ------------------------------------------------------------
    bgContent = (
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 opacity-[0.02] grid-hairlines" />

        {/* perspective wireframe outlines */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.05]" xmlns="http://www.w3.org/2000/svg">
          <g transform="perspective(500px) rotateX(60deg) rotateZ(-15deg) translate(200px, -200px)">
            {/* Outline layers representing e-commerce/pricing tiers */}
            <rect x="100" y="100" width="300" height="400" fill="none" stroke="rgb(var(--ember-rgb))" strokeWidth="1" />
            <rect x="150" y="150" width="300" height="400" fill="none" stroke="rgb(var(--ember-bright-rgb))" strokeWidth="1" />
            <rect x="200" y="200" width="300" height="400" fill="none" stroke="rgb(var(--ember-rgb))" strokeWidth="1" />

            <line x1="100" y1="100" x2="200" y2="200" stroke="rgb(var(--ember-rgb) / 0.3)" strokeWidth="1" />
            <line x1="400" y1="100" x2="500" y2="200" stroke="rgb(var(--ember-rgb) / 0.3)" strokeWidth="1" />
            <line x1="100" y1="500" x2="200" y2="600" stroke="rgb(var(--ember-rgb) / 0.3)" strokeWidth="1" />
            <line x1="400" y1="500" x2="500" y2="600" stroke="rgb(var(--ember-rgb) / 0.3)" strokeWidth="1" />
          </g>
        </svg>
      </div>
    );
  } else if (pathname === '/account') {
    // ------------------------------------------------------------
    // /account — AI / INTELLIGENCE
    // ------------------------------------------------------------
    bgContent = (
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Soft intelligence core sphere */}
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ember/5 filter blur-[120px]"
          style={{
            width: '45vw',
            height: '45vw',
            animation: reduced ? 'none' : 'breathingCore 8s ease-in-out infinite',
          }}
        />

        {/* Orbiting fragments */}
        <svg className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] opacity-[0.06]" xmlns="http://www.w3.org/2000/svg">
          <circle cx="300" cy="300" r="200" fill="none" stroke="rgb(var(--ember-rgb))" strokeWidth="1" strokeDasharray="15 350" style={{ animation: reduced ? 'none' : 'coreRotate 25s linear infinite' }} />
          <circle cx="300" cy="300" r="240" fill="none" stroke="rgb(var(--ember-bright-rgb))" strokeWidth="1" strokeDasharray="30 280" style={{ animation: reduced ? 'none' : 'coreRotateCounter 30s linear infinite' }} />
          <circle cx="300" cy="300" r="160" fill="none" stroke="rgb(var(--ember-rgb))" strokeWidth="1.5" strokeDasharray="4 200" style={{ animation: reduced ? 'none' : 'coreRotate 18s linear infinite' }} />
        </svg>

        <style jsx global>{`
          @keyframes breathingCore {
            0%, 100% { transform: translate(-50%, -50%) scale(0.9); opacity: 0.7; }
            50% { transform: translate(-50%, -50%) scale(1.1); opacity: 1; }
          }
          @keyframes coreRotate {
            to { transform: rotate(360deg); }
          }
          @keyframes coreRotateCounter {
            to { transform: rotate(-360deg); }
          }
        `}</style>
      </div>
    );
  } else if (pathname === '/about') {
    // ------------------------------------------------------------
    // /about — ARCHITECTURAL
    // ------------------------------------------------------------
    bgContent = (
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Large slow-moving diagonal grid structures */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.04]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="grid-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgb(var(--ember-rgb))" stopOpacity="0.8" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </linearGradient>
          </defs>
          
          {/* Architectural structural lines */}
          <line x1="0" y1="20%" x2="100%" y2="80%" stroke="url(#grid-grad)" strokeWidth="1.5" />
          <line x1="0" y1="80%" x2="100%" y2="20%" stroke="url(#grid-grad)" strokeWidth="1.5" />
          <line x1="20%" y1="0" x2="20%" y2="100%" stroke="rgb(var(--ember-rgb) / 0.2)" strokeWidth="1" />
          <line x1="80%" y1="0" x2="80%" y2="100%" stroke="rgb(var(--ember-rgb) / 0.2)" strokeWidth="1" />
          <circle cx="20%" cy="44%" r="4" fill="rgb(var(--ember-bright-rgb))" />
          <circle cx="80%" cy="56%" r="4" fill="rgb(var(--ember-bright-rgb))" />
        </svg>
      </div>
    );
  } else if (pathname === '/login' || pathname === '/signup') {
    // ------------------------------------------------------------
    // /login + /signup — CINEMATIC VOID
    // ------------------------------------------------------------
    bgContent = (
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Single breathing warm ambient glow in the lower corner */}
        <div
          className="absolute bottom-0 right-0 rounded-full bg-ember/5 filter blur-[130px]"
          style={{
            width: '50vw',
            height: '50vw',
            animation: reduced ? 'none' : 'breathingCore 10s ease-in-out infinite',
          }}
        />
        <style jsx global>{`
          @keyframes breathingCore {
            0%, 100% { transform: scale(0.9); opacity: 0.6; }
            50% { transform: scale(1.15); opacity: 1; }
          }
        `}</style>
      </div>
    );
  }

  return bgContent;
}
