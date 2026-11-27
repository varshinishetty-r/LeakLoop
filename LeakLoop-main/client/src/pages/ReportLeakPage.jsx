import React, { useState, useEffect } from 'react';
import { 
  Droplet, 
  AlertTriangle, 
  Camera, 
  MapPin, 
  CheckCircle, 
  Clock, 
  ArrowRight, 
  Copy, 
  Check, 
  X, 
  Bell, 
  Wrench,
  ChevronDown
} from 'lucide-react';
import { getLocations, checkActiveLeakAtLocation, reportLeak, alertStillLeaking } from '../api';
import Button from '../components/Button';

export default function ReportLeakPage({ initialLocationId, onNavigateToTrack, onResetLocation }) {
  const [locations, setLocations] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState(initialLocationId || '');
  const [severity, setSeverity] = useState('steady'); // default to steady
  const [userNote, setUserNote] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [loadingLocations, setLoadingLocations] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Active duplicate check state
  const [activeTicket, setActiveTicket] = useState(null);
  const [allowOverride, setAllowOverride] = useState(false);
  const [checkingActive, setCheckingActive] = useState(false);
  const [stillLeakingSent, setStillLeakingSent] = useState(false);
  const [sendingStillLeaking, setSendingStillLeaking] = useState(false);

  // Success state
  const [submittedTicket, setSubmittedTicket] = useState(null);
  const [copied, setCopied] = useState(false);

  // Load locations
  useEffect(() => {
    async function load() {
      try {
        setLoadingLocations(true);
        const data = await getLocations();
        setLocations(data);
      } catch (err) {
        console.error('Failed to load locations:', err);
      } finally {
        setLoadingLocations(false);
      }
    }
    load();
  }, []);

  // Sync initial location prop if it changes (e.g. from QR scan)
  useEffect(() => {
    if (initialLocationId) {
      setSelectedLocationId(String(initialLocationId));
    }
  }, [initialLocationId]);

  // Check for active open leak whenever selectedLocationId changes
  useEffect(() => {
    setAllowOverride(false);
    if (!selectedLocationId) {
      setActiveTicket(null);
      return;
    }

    async function checkActive() {
      try {
        setCheckingActive(true);
        setStillLeakingSent(false);
        const result = await checkActiveLeakAtLocation(selectedLocationId);
        if (result.hasActiveTicket) {
          setActiveTicket(result.activeTicket);
        } else {
          setActiveTicket(null);
        }
      } catch (err) {
        console.error('Failed to check active leaks:', err);
      } finally {
        setCheckingActive(false);
      }
    }

    checkActive();
  }, [selectedLocationId]);

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setPhotoPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const handleStillLeaking = async () => {
    if (!activeTicket) return;
    try {
      setSendingStillLeaking(true);
      await alertStillLeaking(activeTicket.id);
      setStillLeakingSent(true);
    } catch (err) {
      alert(err.message || 'Failed to send alert.');
    } finally {
      setSendingStillLeaking(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedLocationId) {
      setFormError('Please select or scan a campus location.');
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      const formData = new FormData();
      formData.append('location_id', selectedLocationId);
      formData.append('severity', severity);
      if (userNote.trim()) formData.append('user_note', userNote.trim());
      if (photoFile) formData.append('photo', photoFile);
      if (allowOverride) formData.append('override_duplicate', 'true');

      const result = await reportLeak(formData);
      setSubmittedTicket(result.ticket);

      // Save recent ticket number to localStorage for quick tracking
      try {
        const recent = JSON.parse(localStorage.getItem('leakloop_recent_tickets') || '[]');
        const updated = [result.ticket.ticket_number, ...recent.filter(t => t !== result.ticket.ticket_number)].slice(0, 5);
        localStorage.setItem('leakloop_recent_tickets', JSON.stringify(updated));
      } catch (e) {
        // ignore
      }
    } catch (err) {
      if (err.existingTicket && !allowOverride) {
        setActiveTicket(err.existingTicket);
      } else {
        setFormError(err.message || 'Failed to submit report. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copyTicketCode = () => {
    if (!submittedTicket) return;
    navigator.clipboard.writeText(submittedTicket.ticket_number);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const resetForm = () => {
    setSubmittedTicket(null);
    setUserNote('');
    removePhoto();
    setFormError('');
    setAllowOverride(false);
    if (onResetLocation) onResetLocation();
  };

  const selectedLoc = locations.find(l => String(l.id) === String(selectedLocationId));

  // 1. Success Screen
  if (submittedTicket) {
    const formattedDeadline = new Date(submittedTicket.deadline_at).toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    return (
      <div className="max-w-xl mx-auto px-4 py-8 sm:py-12 animate-in fade-in">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl text-center">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
            <CheckCircle className="w-10 h-10" />
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Leak Reported!
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2 mb-6">
            Thank you for saving campus water. Plumber has been auto-assigned.
          </p>

          {/* Ticket Number Card */}
          <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-5 mb-6 text-center">
            <span className="text-xs font-bold text-sky-700 uppercase tracking-wider block mb-1">
              Your Ticket Number
            </span>
            <div className="flex items-center justify-center gap-2">
              <span className="font-mono text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {submittedTicket.ticket_number}
              </span>
              <button
                onClick={copyTicketCode}
                className="p-2 bg-white hover:bg-sky-100 text-sky-700 rounded-lg border border-sky-200 shadow-sm transition active:scale-95"
                title="Copy ticket number"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            {copied && <span className="text-xs text-emerald-600 font-semibold mt-1 block">Copied to clipboard!</span>}
          </div>

          {/* Fix Deadline Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left mb-6 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-medium">Location</span>
              <span className="font-bold text-slate-800 text-right">
                {submittedTicket.location_name} ({submittedTicket.block})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-medium">Assigned Plumber</span>
              <span className="font-bold text-slate-800">
                {submittedTicket.plumber_name || 'Campus Maintenance Team'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="text-slate-700 font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-sky-600" />
                Expected Fix Time
              </span>
              <span className="font-extrabold text-sky-700">
                {formattedDeadline}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              icon={ArrowRight}
              onClick={() => onNavigateToTrack(submittedTicket.ticket_number)}
            >
              Track Report Progress
            </Button>

            <Button
              variant="outline"
              size="md"
              fullWidth
              onClick={resetForm}
            >
              Report Another Leak
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Group locations by block
  const groupedLocations = locations.reduce((acc, loc) => {
    if (!acc[loc.block]) acc[loc.block] = [];
    acc[loc.block].push(loc);
    return acc;
  }, {});

  return (
    <div className="max-w-xl mx-auto px-4 py-8 sm:py-12">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl shadow-slate-200/50">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
            <Droplet className="w-7 h-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Report a Water Leak
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            No login required. Takes under 30 seconds.
          </p>
        </div>

        {formError && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-800 text-sm">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Location Selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              1. Where is the leak? <span className="text-rose-500">*</span>
            </label>

            {initialLocationId && selectedLoc ? (
              /* QR detected banner */
              <div className="p-3.5 bg-emerald-50 border-2 border-emerald-300 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold flex-shrink-0">
                    <Check className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase text-emerald-800">
                      Location Detected from QR
                    </div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {selectedLoc.name}
                    </div>
                    <div className="text-xs text-slate-600">
                      {selectedLoc.block} • {selectedLoc.floor}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLocationId('')}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-900 underline px-2 py-1"
                >
                  Change
                </button>
              </div>
            ) : (
              /* Dropdown picker */
              <div className="relative">
                <select
                  value={selectedLocationId}
                  onChange={(e) => setSelectedLocationId(e.target.value)}
                  disabled={loadingLocations}
                  className="w-full pl-4 pr-10 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 appearance-none"
                  required
                >
                  <option value="">-- Choose a Campus Location --</option>
                  {Object.entries(groupedLocations).map(([block, locs]) => (
                    <optgroup key={block} label={block}>
                      {locs.map(loc => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name} ({loc.floor} • {loc.type})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <ChevronDown className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}
          </div>

          {/* DUPLICATE LEAK WARNING & "STILL LEAKING" BUTTON */}
          {activeTicket && (
            <div className="p-5 bg-amber-50 border-2 border-amber-300 rounded-2xl text-slate-800 animate-in fade-in">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-extrabold text-amber-900 text-base">
                    Active Leak Already Reported!
                  </h3>
                  <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                    A report is currently open for this location so you don't need to create a duplicate.
                  </p>

                  <div className="mt-3 bg-white/80 p-3 rounded-xl border border-amber-200 text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Ticket Number:</span>
                      <span className="font-mono font-bold text-slate-900">
                        {activeTicket.ticket_number}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Current Status:</span>
                      <span className="font-bold text-amber-700 uppercase">
                        {activeTicket.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Assigned Plumber:</span>
                      <span className="font-semibold text-slate-800">
                        {activeTicket.plumber_name || 'Maintenance Team'}
                      </span>
                    </div>
                  </div>

                  {stillLeakingSent ? (
                    <div className="mt-3 p-3 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
                      <Check className="w-4 h-4" />
                      <span>Plumber & Admin notified: "Still Leaking!"</span>
                    </div>
                  ) : (
                    <div className="mt-4 pt-2 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={handleStillLeaking}
                        disabled={sendingStillLeaking}
                        className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-sm transition shadow-sm flex items-center justify-center gap-2 active:scale-98"
                      >
                        <Bell className="w-4 h-4" />
                        <span>{sendingStillLeaking ? 'Alerting...' : 'Still Leaking! Remind Team'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateToTrack(activeTicket.ticket_number)}
                        className="w-full py-2 text-xs font-bold text-slate-600 hover:text-slate-900 text-center"
                      >
                        Track Status of Ticket #{activeTicket.ticket_number} →
                      </button>
                    </div>
                  )}

                  {!allowOverride && (
                    <div className="mt-3 pt-3 border-t border-amber-200/80 text-center">
                      <button
                        type="button"
                        onClick={() => setAllowOverride(true)}
                        className="text-xs font-semibold text-amber-800 hover:text-amber-950 underline"
                      >
                        Different issue here? Report a new leak →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Form fields shown if no active ticket or if user explicitly reporting new issue */}
          {(!activeTicket || allowOverride) && (
            <>
              {/* 2. Severity Selector (Big Buttons) */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  2. Leak Severity <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Small drip */}
                  <button
                    type="button"
                    onClick={() => setSeverity('drip')}
                    className={`p-4 rounded-2xl border-2 text-left transition active:scale-98 flex flex-col justify-between ${
                      severity === 'drip'
                        ? 'border-sky-500 bg-sky-50 text-sky-900 shadow-sm ring-2 ring-sky-500/20'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-2xl mb-1">💧</div>
                      <div className="font-extrabold text-sm">Small drip</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Slow drops</div>
                    </div>
                    <div className="mt-3 text-[11px] font-bold text-sky-700 bg-sky-100/60 px-2 py-0.5 rounded w-fit">
                      Fix in 72h
                    </div>
                  </button>

                  {/* Steady leak */}
                  <button
                    type="button"
                    onClick={() => setSeverity('steady')}
                    className={`p-4 rounded-2xl border-2 text-left transition active:scale-98 flex flex-col justify-between ${
                      severity === 'steady'
                        ? 'border-sky-500 bg-sky-50 text-sky-900 shadow-sm ring-2 ring-sky-500/20'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-2xl mb-1">🌊</div>
                      <div className="font-extrabold text-sm">Steady leak</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Continuous stream</div>
                    </div>
                    <div className="mt-3 text-[11px] font-bold text-sky-700 bg-sky-100/60 px-2 py-0.5 rounded w-fit">
                      Fix in 24h
                    </div>
                  </button>

                  {/* Burst pipe */}
                  <button
                    type="button"
                    onClick={() => setSeverity('burst')}
                    className={`p-4 rounded-2xl border-2 text-left transition active:scale-98 flex flex-col justify-between ${
                      severity === 'burst'
                        ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-sm ring-2 ring-rose-500/20'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-2xl mb-1">🚨</div>
                      <div className="font-extrabold text-sm text-rose-700">Burst pipe</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Gushing water!</div>
                    </div>
                    <div className="mt-3 text-[11px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded w-fit">
                      Urgent: 2h
                    </div>
                  </button>
                </div>
              </div>

              {/* 3. Optional Photo Upload */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  3. Photo Proof <span className="text-slate-400 font-normal lowercase">(optional)</span>
                </label>

                {photoPreview ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 p-2 flex items-center justify-between">
                    <img
                      src={photoPreview}
                      alt="Leak preview"
                      className="w-20 h-20 object-cover rounded-xl"
                    />
                    <div className="flex-1 px-3">
                      <div className="text-xs font-bold text-slate-800 truncate">
                        {photoFile?.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {Math.round((photoFile?.size || 0) / 1024)} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                      title="Remove photo"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-slate-300 hover:border-sky-400 bg-slate-50 hover:bg-sky-50/50 rounded-2xl p-5 flex flex-col items-center justify-center cursor-pointer transition">
                    <Camera className="w-7 h-7 text-sky-600 mb-1" />
                    <span className="text-sm font-bold text-slate-700">
                      Snap or Upload Photo
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      JPG, PNG, WEBP, HEIC up to 30MB
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* 4. Optional Note */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  4. Note <span className="text-slate-400 font-normal lowercase">(optional)</span>
                </label>
                <textarea
                  rows="2"
                  value={userNote}
                  onChange={(e) => setUserNote(e.target.value)}
                  placeholder="e.g., Tap 2 under the middle mirror won't shut completely..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                ></textarea>
              </div>

              {/* Submit Big Button */}
              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={submitting}
                >
                  Submit Leak Report
                </Button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

