import React, { useState, useEffect } from 'react';
import { 
  Search, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  MapPin, 
  Wrench, 
  Droplet, 
  RotateCcw, 
  ThumbsUp, 
  ThumbsDown, 
  Image as ImageIcon,
  Check,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { trackTicket, verifyFix } from '../api';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';

export default function TrackStatusPage({ initialTicketNumber, onNavigateToReport }) {
  const [ticketNumberInput, setTicketNumberInput] = useState(initialTicketNumber || '');
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recentTickets, setRecentTickets] = useState([]);

  // Verification state
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState('');
  const [verifyError, setVerifyError] = useState('');

  // Load recent tickets from localStorage
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('leakloop_recent_tickets') || '[]');
      setRecentTickets(stored);
    } catch (e) {
      // ignore
    }
  }, []);

  // Fetch ticket if initialTicketNumber provided
  useEffect(() => {
    if (initialTicketNumber) {
      setTicketNumberInput(initialTicketNumber);
      handleSearch(initialTicketNumber);
    }
  }, [initialTicketNumber]);

  const handleSearch = async (numToSearch) => {
    const code = (numToSearch || ticketNumberInput).trim().toUpperCase();
    if (!code) {
      setError('Please enter a ticket number (e.g. LL-202611-0001).');
      return;
    }

    setLoading(true);
    setError('');
    setVerifyMessage('');
    setVerifyError('');

    try {
      const data = await trackTicket(code);
      setTicket(data);
      // Update recent
      setRecentTickets(prev => {
        const next = [data.ticket_number, ...prev.filter(t => t !== data.ticket_number)].slice(0, 5);
        localStorage.setItem('leakloop_recent_tickets', JSON.stringify(next));
        return next;
      });
    } catch (err) {
      setTicket(null);
      setError(err.message || 'Ticket not found.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (isFixed) => {
    if (!ticket) return;
    setVerifying(true);
    setVerifyError('');
    setVerifyMessage('');

    try {
      const result = await verifyFix(ticket.id, isFixed);
      setVerifyMessage(result.message);
      // Refresh ticket details
      const refreshed = await trackTicket(ticket.ticket_number);
      setTicket(refreshed);
    } catch (err) {
      setVerifyError(err.message || 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  // Status progression definitions
  const steps = [
    { key: 'reported', label: 'Reported' },
    { key: 'assigned', label: 'Assigned' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'fixed', label: 'Fixed' },
    { key: 'closed', label: 'Closed' }
  ];

  const getStepIndex = (status) => {
    switch (status) {
      case 'reported': return 0;
      case 'assigned': return 1;
      case 'in_progress': return 2;
      case 'fixed': return 3;
      case 'closed': return 4;
      default: return 0;
    }
  };

  const currentStepIdx = ticket ? getStepIndex(ticket.status) : 0;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 sm:py-12">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Check Report Status
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Follow your leak report live from assignment to user-verified fix
        </p>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-lg shadow-slate-200/50 mb-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={ticketNumberInput}
              onChange={(e) => setTicketNumberInput(e.target.value.toUpperCase())}
              placeholder="Enter ticket code (e.g. LL-202611-0001)"
              className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 font-mono text-base uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            icon={Search}
          >
            Track Status
          </Button>
        </form>

        {/* Recent Tickets pills */}
        {recentTickets.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2 overflow-x-auto text-xs text-slate-500">
            <span className="font-semibold whitespace-nowrap">Recent:</span>
            {recentTickets.map(num => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  setTicketNumberInput(num);
                  handleSearch(num);
                }}
                className="px-2.5 py-1 bg-slate-100 hover:bg-sky-50 hover:text-sky-700 font-mono rounded-lg transition"
              >
                {num}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Error state */}
      {error && (
        <div className="mb-8 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-800 text-sm">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600 mt-0.5" />
          <div>
            <div className="font-bold">Ticket Not Found</div>
            <div>{error}</div>
          </div>
        </div>
      )}

      {/* Ticket Details Display */}
      {ticket && (
        <div className="space-y-6 animate-in fade-in">
          {/* Overdue Alert Banner */}
          {ticket.is_overdue && (
            <div className="p-4 bg-rose-600 text-white rounded-2xl shadow-lg shadow-rose-600/25 flex items-center gap-3">
              <ShieldAlert className="w-6 h-6 flex-shrink-0 animate-pulse" />
              <div>
                <div className="font-black text-sm uppercase tracking-wide">
                  Attention: Overdue Leak
                </div>
                <div className="text-xs text-rose-100 mt-0.5">
                  This leak is past its target fix deadline. Campus management has been notified.
                </div>
              </div>
            </div>
          )}

          {/* Repeat Leak Tag Banner */}
          {ticket.is_repeat_leak && (
            <div className="p-4 bg-amber-500 text-slate-900 rounded-2xl shadow-sm flex items-center gap-3">
              <RotateCcw className="w-5 h-5 flex-shrink-0 text-slate-950" />
              <div>
                <div className="font-black text-xs uppercase tracking-wider text-amber-950">
                  Repeat Leak Location
                </div>
                <div className="text-xs font-semibold text-amber-950">
                  This spot has had {ticket.past_ticket_count} leak reports in the last 60 days.
                </div>
              </div>
            </div>
          )}

          {/* Main Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl shadow-slate-200/50">
            {/* Ticket Header & Status Pill */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-200">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Ticket Reference
                </div>
                <div className="font-mono text-2xl font-black text-slate-900">
                  {ticket.ticket_number}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className={`px-3 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wide ${
                  ticket.is_overdue
                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                    : ticket.status === 'closed'
                    ? 'bg-emerald-100 text-emerald-800'
                    : ticket.status === 'fixed'
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {ticket.is_overdue ? 'Overdue • ' : ''}
                  {ticket.status.replace('_', ' ')}
                </span>
              </div>
            </div>

            {/* 5-Step Visual Progress Bar */}
            <div className="py-8">
              <div className="relative flex items-center justify-between">
                {/* Connecting Line */}
                <div className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-slate-200 w-full -z-0"></div>
                <div
                  className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-sky-600 transition-all duration-500 -z-0"
                  style={{ width: `${(currentStepIdx / (steps.length - 1)) * 100}%` }}
                ></div>

                {steps.map((st, idx) => {
                  const isDone = idx <= currentStepIdx;
                  const isCurrent = idx === currentStepIdx;
                  return (
                    <div key={st.key} className="flex flex-col items-center relative z-10">
                      <div
                        className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm transition-all shadow-sm ${
                          isDone
                            ? 'bg-sky-600 text-white ring-4 ring-white'
                            : 'bg-slate-200 text-slate-500 ring-4 ring-white'
                        } ${isCurrent ? 'ring-sky-200 ring-8 scale-110' : ''}`}
                      >
                        {isDone ? <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" /> : idx + 1}
                      </div>
                      <span className={`text-[10px] sm:text-xs font-bold mt-2 whitespace-nowrap ${
                        isCurrent ? 'text-sky-700' : isDone ? 'text-slate-800' : 'text-slate-400'
                      }`}>
                        {st.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Verification Prompt for User (When Plumber Marked it Fixed) */}
            {ticket.status === 'fixed' && (
              <div className="my-6 p-6 bg-gradient-to-br from-sky-50 to-blue-50 border-2 border-sky-300 rounded-3xl shadow-sm">
                <div className="text-center max-w-md mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-sky-600 text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-sky-600/20">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-slate-900">
                    Plumber completed work. Is it fixed?
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 mb-5">
                    Please check the tap or pipe. Your confirmation verifies whether this ticket can be closed.
                  </p>

                  {verifyError && (
                    <div className="mb-4 p-3 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-200 font-semibold">
                      {verifyError}
                    </div>
                  )}

                  {verifyMessage && (
                    <div className="mb-4 p-3 bg-emerald-50 text-emerald-800 text-xs rounded-xl border border-emerald-200 font-semibold">
                      {verifyMessage}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Button
                      variant="success"
                      size="lg"
                      icon={ThumbsUp}
                      loading={verifying}
                      onClick={() => handleVerify(true)}
                    >
                      Yes, It's Fixed!
                    </Button>
                    <Button
                      variant="danger"
                      size="lg"
                      icon={ThumbsDown}
                      loading={verifying}
                      onClick={() => handleVerify(false)}
                    >
                      No, Still Leaking
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Closed Banner */}
            {ticket.status === 'closed' && (
              <div className="my-6 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-emerald-800 text-xs sm:text-sm">
                <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <div>
                  <span className="font-bold">Ticket Closed: </span>
                  Repair verified and signed off by campus user on{' '}
                  {new Date(ticket.closed_at).toLocaleDateString()}.
                </div>
              </div>
            )}

            {/* Reopened Alert */}
            {ticket.reopen_count > 0 && ticket.status !== 'closed' && (
              <div className="my-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>
                    This ticket has been <strong>reopened ({ticket.reopen_count}x)</strong> following user feedback.
                  </span>
                </div>
              </div>
            )}

            {/* Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-xs sm:text-sm">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="text-slate-400 font-bold uppercase text-[10px] mb-1">
                  Location
                </div>
                <div className="font-extrabold text-slate-900">{ticket.location_name}</div>
                <div className="text-slate-500 text-xs mt-0.5">
                  {ticket.block} • {ticket.floor}
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="text-slate-400 font-bold uppercase text-[10px] mb-1">
                  Assigned Plumber
                </div>
                <div className="font-extrabold text-slate-900">
                  {ticket.plumber_name || 'Campus Maintenance'}
                </div>
                {ticket.plumber_phone && (
                  <div className="text-slate-500 text-xs font-mono mt-0.5">
                    {ticket.plumber_phone}
                  </div>
                )}
              </div>

              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="text-slate-400 font-bold uppercase text-[10px] mb-1">
                  Severity & Target Fix Time
                </div>
                <div className="font-extrabold text-slate-900 capitalize">
                  {ticket.severity} Leak
                </div>
                <div className="text-slate-500 text-xs mt-0.5">
                  Deadline: {new Date(ticket.deadline_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>

              {/* Water Wasted approximate counter */}
              <div className="bg-sky-50 p-4 rounded-2xl border border-sky-100">
                <div className="text-sky-600 font-bold uppercase text-[10px] mb-1 flex items-center justify-between">
                  <span>Water Loss</span>
                  <span className="text-[9px] bg-sky-200/60 px-1.5 py-0.2 rounded font-normal">
                    {ticket.water_wasted?.label}
                  </span>
                </div>
                <div className="font-extrabold text-sky-950 text-base">
                  ~{ticket.water_wasted?.litres || 0} Litres
                </div>
                <div className="text-sky-700 text-[11px] mt-0.5">
                  Rate: {ticket.water_wasted?.rateLph} L/hr • Open: {ticket.water_wasted?.hoursOpen}h
                </div>
              </div>
            </div>

            {/* Note if user left one */}
            {ticket.user_note && (
              <div className="mt-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs">
                <span className="font-bold text-slate-600 block mb-1">Reporter's Note:</span>
                <span className="text-slate-800 italic">"{ticket.user_note}"</span>
              </div>
            )}

            {/* Before and After Photos */}
            {(ticket.before_photo_url || ticket.after_photo_url) && (
              <div className="mt-6 pt-6 border-t border-slate-200">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Photo Documentation
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {ticket.before_photo_url && (
                    <div className="border border-slate-200 rounded-2xl p-3 bg-slate-50 text-center">
                      <span className="text-xs font-bold text-slate-700 block mb-2">
                        Before (Reported by User)
                      </span>
                      <img
                        src={ticket.before_photo_url}
                        alt="Initial leak"
                        className="w-full h-44 object-cover rounded-xl border border-slate-200 shadow-sm"
                      />
                    </div>
                  )}

                  {ticket.after_photo_url && (
                    <div className="border border-emerald-200 rounded-2xl p-3 bg-emerald-50 text-center">
                      <span className="text-xs font-bold text-emerald-800 block mb-2">
                        After Repair (Uploaded by Plumber)
                      </span>
                      <img
                        src={ticket.after_photo_url}
                        alt="Repaired leak"
                        className="w-full h-44 object-cover rounded-xl border border-emerald-200 shadow-sm"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Empty State when no search done */}
      {!ticket && !loading && !error && (
        <EmptyState
          icon={Search}
          title="No Ticket Loaded"
          message="Enter your 10-character ticket number above (from your submission confirmation or SMS) to check repair status."
          actionLabel="Report a New Leak"
          onAction={onNavigateToReport}
        />
      )}
    </div>
  );
}

