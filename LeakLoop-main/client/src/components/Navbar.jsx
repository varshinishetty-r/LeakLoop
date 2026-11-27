import React, { useState } from 'react';
import { 
  Droplets, 
  Clock, 
  FastForward, 
  QrCode, 
  Menu, 
  X, 
  Shield, 
  Wrench, 
  User, 
  AlertTriangle, 
  Search, 
  FileText, 
  ClipboardCheck, 
  Bell,
  Settings as SettingsIcon,
  ChevronDown,
  Home,
  LogOut,
  MapPin,
  RotateCcw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTime } from '../context/TimeContext';

export default function Navbar({ 
  activePage, 
  setActivePage, 
  activeAdminTab, 
  setActiveAdminTab, 
  activePlumberTab, 
  setActivePlumberTab 
}) {
  const { user, currentInterface, switchInterface, switchPlumber } = useAuth();
  const { formattedTime, offsetHours, skipAhead, resetTimeToNow, isUpdating } = useTime();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPlumberPicker, setShowPlumberPicker] = useState(false);

  const handleInterfaceToggle = async (mode) => {
    await switchInterface(mode);
    setMobileMenuOpen(false);

    if (mode === 'user') {
      setActivePage('home');
    } else if (mode === 'staff') {
      setActivePage('plumber');
    } else if (mode === 'admin') {
      setActivePage('admin');
    }
  };

  const navigate = (page, tab = null) => {
    setActivePage(page);
    if (tab && page === 'admin' && setActiveAdminTab) {
      setActiveAdminTab(tab);
    }
    if (tab && page === 'plumber' && setActivePlumberTab) {
      setActivePlumberTab(tab);
    }
    setMobileMenuOpen(false);
  };

  const NavItem = ({ active, onClick, icon: Icon, label, badge, badgeColor = 'bg-slate-100 text-slate-700' }) => (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-sm transition-all duration-150 text-left ${
        active
          ? currentInterface === 'user'
            ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25 translate-x-1'
            : currentInterface === 'staff'
            ? 'bg-amber-600 text-white shadow-md shadow-amber-600/25 translate-x-1'
            : 'bg-purple-700 text-white shadow-md shadow-purple-700/25 translate-x-1'
          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
      }`}
    >
      <div className="flex items-center gap-3">
        <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
        <span className="truncate">{label}</span>
      </div>
      {badge && (
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${active ? 'bg-white/20 text-white' : badgeColor}`}>
          {badge}
        </span>
      )}
    </button>
  );

  return (
    <>
      {/* ================= MOBILE TOP BAR (< md) ================= */}
      <div className="md:hidden bg-white border-b border-slate-200 sticky top-0 z-40 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-600 to-sky-400 text-white flex items-center justify-center">
            <Droplets className="w-4 h-4" />
          </div>
          <span className="font-black text-base text-slate-900">LeakLoop</span>
        </div>

        {/* 3-way toggle button compact on mobile */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-[11px] font-bold">
          <button
            onClick={() => handleInterfaceToggle('user')}
            className={`px-2 py-1 rounded-lg transition ${
              currentInterface === 'user' ? 'bg-sky-600 text-white' : 'text-slate-600'
            }`}
          >
            User
          </button>
          <button
            onClick={() => handleInterfaceToggle('staff')}
            className={`px-2 py-1 rounded-lg transition ${
              currentInterface === 'staff' ? 'bg-amber-600 text-white' : 'text-slate-600'
            }`}
          >
            Staff
          </button>
          <button
            onClick={() => handleInterfaceToggle('admin')}
            className={`px-2 py-1 rounded-lg transition ${
              currentInterface === 'admin' ? 'bg-purple-700 text-white' : 'text-slate-600'
            }`}
          >
            Admin
          </button>
        </div>

        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 text-slate-700 hover:bg-slate-100 rounded-xl"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* ================= DESKTOP & MOBILE SIDEBAR ================= */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ease-in-out md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Top: Logo & Interface Selector */}
        <div className="p-5 border-b border-slate-100">
          {/* Logo */}
          <div className="flex items-center justify-between mb-5">
            <div
              onClick={() => {
                if (currentInterface === 'user') navigate('home');
                else if (currentInterface === 'staff') navigate('plumber');
                else navigate('admin');
              }}
              className="flex items-center gap-3 cursor-pointer select-none group"
            >
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-600 to-sky-400 text-white flex items-center justify-center shadow-md shadow-sky-500/20 group-hover:scale-105 transition">
                <Droplets className="w-6 h-6 fill-white/20" />
              </div>
              <div>
                <div className="font-black text-lg text-slate-900 tracking-tight leading-none group-hover:text-sky-600 transition">
                  LeakLoop
                </div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">
                  Campus Water Defense
                </div>
              </div>
            </div>

            {/* Mobile close button */}
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3-WAY INTERFACE TOGGLE PILL (Prominent in sidebar) */}
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5 px-1">
              Select Interface Mode
            </div>
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-inner">
              <button
                type="button"
                onClick={() => handleInterfaceToggle('user')}
                className={`py-2 px-1 rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 ${
                  currentInterface === 'user'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>User</span>
              </button>

              <button
                type="button"
                onClick={() => handleInterfaceToggle('staff')}
                className={`py-2 px-1 rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 ${
                  currentInterface === 'staff'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Staff</span>
              </button>

              <button
                type="button"
                onClick={() => handleInterfaceToggle('admin')}
                className={`py-2 px-1 rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 ${
                  currentInterface === 'admin'
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            </div>
          </div>
        </div>

        {/* Middle: Vertical Navigation Links (Strictly Per Interface) */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-2 py-1">
            {currentInterface === 'user' ? 'Public Campus Menu' : currentInterface === 'staff' ? 'Plumber Station' : 'Administration Menu'}
          </div>

          {/* === USER INTERFACE LINKS === */}
          {currentInterface === 'user' && (
            <>
              <NavItem
                active={activePage === 'home'}
                onClick={() => navigate('home')}
                icon={Home}
                label="Home Overview"
              />
              <NavItem
                active={activePage === 'report'}
                onClick={() => navigate('report')}
                icon={AlertTriangle}
                label="Report a Leak"
                badge="Fast"
                badgeColor="bg-sky-100 text-sky-800"
              />
              <NavItem
                active={activePage === 'track'}
                onClick={() => navigate('track')}
                icon={Search}
                label="Check Report Status"
              />
              <NavItem
                active={activePage === 'locations'}
                onClick={() => navigate('locations')}
                icon={QrCode}
                label="Campus QR Stickers"
              />
            </>
          )}

          {/* === STAFF / PLUMBER LINKS === */}
          {currentInterface === 'staff' && (
            <>
              <NavItem
                active={activePage === 'plumber' && activePlumberTab === 'tasks'}
                onClick={() => navigate('plumber', 'tasks')}
                icon={Wrench}
                label="My Assigned Tasks"
              />
              <NavItem
                active={activePage === 'plumber' && activePlumberTab === 'monthly'}
                onClick={() => navigate('plumber', 'monthly')}
                icon={ClipboardCheck}
                label="Monthly Inspections"
              />
              <NavItem
                active={activePage === 'plumber' && activePlumberTab === 'notifications'}
                onClick={() => navigate('plumber', 'notifications')}
                icon={Bell}
                label="Alerts & Reminders"
              />

              {/* Plumber Account Switcher */}
              <div className="pt-3 mt-3 border-t border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-2 mb-1.5">
                  Assigned Plumber Account
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-amber-50/60 rounded-xl border border-amber-200">
                  <button
                    onClick={() => switchPlumber('plumber1@leakloop.campus')}
                    className={`py-1.5 px-2 text-xs font-bold rounded-lg transition ${
                      user?.email === 'plumber1@leakloop.campus'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    Ramesh (P1)
                  </button>
                  <button
                    onClick={() => switchPlumber('plumber2@leakloop.campus')}
                    className={`py-1.5 px-2 text-xs font-bold rounded-lg transition ${
                      user?.email === 'plumber2@leakloop.campus'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    Suresh (P2)
                  </button>
                </div>
              </div>
            </>
          )}

          {/* === ADMIN INTERFACE LINKS === */}
          {currentInterface === 'admin' && (
            <>
              <NavItem
                active={activePage === 'admin' && activeAdminTab === 'tickets'}
                onClick={() => navigate('admin', 'tickets')}
                icon={Droplets}
                label="All Leaks & Dashboard"
              />
              <NavItem
                active={activePage === 'admin' && activeAdminTab === 'inspections'}
                onClick={() => navigate('admin', 'inspections')}
                icon={ClipboardCheck}
                label="Monthly Checks"
              />
              <NavItem
                active={activePage === 'admin' && activeAdminTab === 'reports'}
                onClick={() => navigate('admin', 'reports')}
                icon={FileText}
                label="Monthly Reports & Print"
              />
              <NavItem
                active={activePage === 'locations'}
                onClick={() => navigate('locations')}
                icon={QrCode}
                label="Locations & QR Codes"
              />
              <NavItem
                active={activePage === 'admin' && activeAdminTab === 'settings'}
                onClick={() => navigate('admin', 'settings')}
                icon={SettingsIcon}
                label="Settings & SLAs"
              />
            </>
          )}
        </div>

        {/* Bottom Footer: Virtual Clock & User Tag */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 space-y-3">
          {/* Virtual Time Card */}
          <div className="bg-slate-900 text-white p-3 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase mb-1">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-sky-400" />
                Virtual Clock
              </span>
              {offsetHours > 0 && (
                <span className="text-amber-400 font-mono">+{offsetHours}h</span>
              )}
            </div>
            <div className="font-mono text-xs font-bold text-sky-300 truncate mb-2">
              {formattedTime}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => skipAhead(24)}
                disabled={isUpdating}
                className="flex-1 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition active:scale-95 disabled:opacity-50"
                title="Advance time by 24h"
              >
                <FastForward className="w-3 h-3" />
                <span>+24h</span>
              </button>
              {offsetHours > 0 && (
                <button
                  onClick={resetTimeToNow}
                  disabled={isUpdating}
                  className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-[11px] font-semibold transition"
                  title="Reset clock"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* User Status Tag */}
          <div className="px-1 text-xs text-slate-500 flex items-center justify-between">
            <div className="truncate">
              {currentInterface === 'user' ? (
                <span className="font-bold text-slate-700">Public Campus User</span>
              ) : currentInterface === 'staff' ? (
                <div>
                  <span className="block font-bold text-slate-800 truncate">{user?.name}</span>
                  <span className="text-[10px] text-amber-700 font-semibold">Plumber</span>
                </div>
              ) : (
                <div>
                  <span className="block font-bold text-slate-800">Anita Sharma</span>
                  <span className="text-[10px] text-purple-700 font-semibold">Estate Admin</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Backdrop for mobile drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm md:hidden"
        ></div>
      )}
    </>
  );
}
