import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TimeProvider } from './context/TimeContext';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import LocationsPage from './pages/LocationsPage';
import ReportLeakPage from './pages/ReportLeakPage';
import TrackStatusPage from './pages/TrackStatusPage';
import PlumberPage from './pages/PlumberPage';
import AdminPage from './pages/AdminPage';

function AppContent() {
  const { currentInterface, switchInterface } = useAuth();
  const [activePage, setActivePage] = useState('home');
  const [selectedLocationId, setSelectedLocationId] = useState(null);
  const [activeTicketNumber, setActiveTicketNumber] = useState(null);

  // Tab states for child pages
  const [activeAdminTab, setActiveAdminTab] = useState('tickets');
  const [activePlumberTab, setActivePlumberTab] = useState('tasks');

  // Check URL query params on load (e.g. from QR scan: /report?location=3 or ?location=3 or ?ticket=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const locId = params.get('location');
    const ticketNum = params.get('ticket');

    if (locId) {
      setSelectedLocationId(locId);
      setActivePage('report');
      if (switchInterface) switchInterface('user');
    } else if (ticketNum) {
      setActiveTicketNumber(ticketNum);
      setActivePage('track');
      if (switchInterface) switchInterface('user');
    }
  }, []);

  // Strict interface separation guard
  useEffect(() => {
    if (currentInterface === 'user') {
      if (activePage === 'plumber' || activePage === 'admin') {
        setActivePage('home');
      }
    } else if (currentInterface === 'staff') {
      if (activePage !== 'plumber') {
        setActivePage('plumber');
      }
    } else if (currentInterface === 'admin') {
      if (activePage !== 'admin' && activePage !== 'locations') {
        setActivePage('admin');
      }
    }
  }, [currentInterface]);

  const handleOpenReport = (locationId) => {
    setSelectedLocationId(locationId);
    setActivePage('report');
  };

  const handleNavigateToTrack = (ticketNumber) => {
    setActiveTicketNumber(ticketNumber);
    setActivePage('track');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col md:flex-row">
      {/* Left Navigation Bar / Sidebar */}
      <Navbar
        activePage={activePage}
        setActivePage={setActivePage}
        activeAdminTab={activeAdminTab}
        setActiveAdminTab={setActiveAdminTab}
        activePlumberTab={activePlumberTab}
        setActivePlumberTab={setActivePlumberTab}
      />

      {/* Main Content Area (Offset by sidebar width on desktop) */}
      <div className="flex-1 md:pl-72 flex flex-col min-w-0 min-h-screen">
        <main className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
          {/* ================= USER INTERFACE ONLY ================= */}
          {currentInterface === 'user' && (
            <>
              {activePage === 'home' && (
                <HomePage onNavigate={setActivePage} />
              )}

              {activePage === 'report' && (
                <ReportLeakPage
                  initialLocationId={selectedLocationId}
                  onNavigateToTrack={handleNavigateToTrack}
                  onResetLocation={() => setSelectedLocationId(null)}
                />
              )}

              {activePage === 'track' && (
                <TrackStatusPage
                  initialTicketNumber={activeTicketNumber}
                  onNavigateToReport={() => setActivePage('report')}
                />
              )}

              {activePage === 'locations' && (
                <LocationsPage onOpenReport={handleOpenReport} />
              )}
            </>
          )}

          {/* ================= STAFF / PLUMBER INTERFACE ONLY ================= */}
          {currentInterface === 'staff' && (
            <PlumberPage
              onNavigateToTrack={handleNavigateToTrack}
              activeTab={activePlumberTab}
              setActiveTab={setActivePlumberTab}
            />
          )}

          {/* ================= ADMIN INTERFACE ONLY ================= */}
          {currentInterface === 'admin' && (
            <>
              {activePage === 'admin' && (
                <AdminPage
                  onNavigateToLocations={() => setActivePage('locations')}
                  onNavigateToTrack={handleNavigateToTrack}
                  activeTab={activeAdminTab}
                  setActiveTab={setActiveAdminTab}
                />
              )}

              {activePage === 'locations' && (
                <LocationsPage onOpenReport={handleOpenReport} />
              )}
            </>
          )}
        </main>

        <footer className="bg-white border-t border-slate-200 py-6 px-4 text-center text-xs text-slate-500 mt-auto">
          <div className="max-w-7xl mx-auto">
            <p className="font-semibold text-slate-700">LeakLoop • Campus Water Leak Management</p>
            <p className="mt-1">
              Active Mode:{' '}
              <span className="font-extrabold uppercase text-slate-900">
                {currentInterface === 'user' ? 'Public Campus User' : currentInterface === 'staff' ? 'Plumber Staff Workstation' : 'Estate Administrator'}
              </span>
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <TimeProvider>
        <AppContent />
      </TimeProvider>
    </AuthProvider>
  );
}
