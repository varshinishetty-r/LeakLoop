import React from 'react';
import { Droplets, AlertTriangle, Search, QrCode, ArrowRight, ShieldCheck, Clock, Users } from 'lucide-react';
import Button from '../components/Button';

export default function HomePage({ onNavigate }) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      {/* Hero Section */}
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-100 text-sky-800 text-xs sm:text-sm font-semibold mb-4">
          <Droplets className="w-4 h-4 text-sky-600" />
          <span>Campus Water Conservation</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight mb-4">
          Report leaks fast. <br className="hidden sm:inline" />
          <span className="text-sky-600">Save every drop.</span>
        </h1>
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
          Spotted a dripping tap, leaking pipe, or overflowing water tank on campus?
          Report it in under 30 seconds with no login required.
        </p>
      </div>

      {/* Primary Big Touch Buttons (Mobile First) */}
      <div className="space-y-4 max-w-md mx-auto mb-12">
        <button
          onClick={() => onNavigate('report')}
          className="w-full bg-gradient-to-r from-sky-600 to-sky-700 hover:from-sky-700 hover:to-sky-800 text-white rounded-2xl p-5 shadow-lg shadow-sky-600/25 flex items-center justify-between text-left transition transform active:scale-[0.98] group"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition">
              <AlertTriangle className="w-7 h-7 text-white" />
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight">Report a Leak</div>
              <div className="text-sm text-sky-100 mt-0.5">
                Pick location or scan sticker QR
              </div>
            </div>
          </div>
          <ArrowRight className="w-6 h-6 text-sky-200 group-hover:translate-x-1 transition" />
        </button>

        <button
          onClick={() => onNavigate('track')}
          className="w-full bg-white hover:bg-slate-50 text-slate-800 border-2 border-slate-200 hover:border-slate-300 rounded-2xl p-5 shadow-sm flex items-center justify-between text-left transition transform active:scale-[0.98] group"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0 group-hover:bg-sky-50 transition">
              <Search className="w-7 h-7 text-sky-600" />
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight">Check Report Status</div>
              <div className="text-sm text-slate-500 mt-0.5">
                Enter ticket number to track progress
              </div>
            </div>
          </div>
          <ArrowRight className="w-6 h-6 text-slate-400 group-hover:translate-x-1 transition" />
        </button>

        <button
          onClick={() => onNavigate('locations')}
          className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded-2xl p-4 shadow-sm flex items-center justify-between text-left transition transform active:scale-[0.98] group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center flex-shrink-0 text-sky-400">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-bold">Campus QR Codes & Locations</div>
              <div className="text-xs text-slate-400">View or print physical QR stickers</div>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-slate-400 group-hover:translate-x-1 transition" />
        </button>
      </div>

      {/* How it works info cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 border-t border-slate-200">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold mb-3">
            1
          </div>
          <h3 className="font-bold text-slate-900 mb-1">Scan or Select</h3>
          <p className="text-sm text-slate-600">
            Scan the QR code glued near the tap or select your building and floor.
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold mb-3">
            2
          </div>
          <h3 className="font-bold text-slate-900 mb-1">Auto-Assigned Plumber</h3>
          <p className="text-sm text-slate-600">
            The assigned block plumber gets instant task details with priority deadline.
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold mb-3">
            3
          </div>
          <h3 className="font-bold text-slate-900 mb-1">Verified Close</h3>
          <p className="text-sm text-slate-600">
            Plumber uploads after-photo and campus users confirm the fix.
          </p>
        </div>
      </div>
    </div>
  );
}

