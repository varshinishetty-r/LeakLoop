import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Droplet, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  RotateCcw, 
  Printer, 
  Search, 
  Filter, 
  Wrench, 
  Eye, 
  X, 
  Save, 
  FastForward, 
  MapPin, 
  Calendar,
  Settings as SettingsIcon,
  FileText,
  Building2,
  Check,
  ChevronRight,
  ClipboardCheck,
  RefreshCw
} from 'lucide-react';
import { 
  getAdminDashboard, 
  getAdminTickets, 
  reassignPlumber, 
  getPlumbers, 
  getMonthlyReport, 
  updateSettings,
  getSettings,
  getInspections,
  getInspectionStats,
  generateInspections
} from '../api';
import { useAuth } from '../context/AuthContext';
import { useTime } from '../context/TimeContext';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';

export default function AdminPage({ onNavigateToLocations, onNavigateToTrack, activeTab: propActiveTab, setActiveTab: propSetActiveTab }) {
  const { user } = useAuth();
  const { virtualTime, formattedTime, offsetHours, skipAhead, resetTimeToNow, isUpdating } = useTime();

  const [localActiveTab, setLocalActiveTab] = useState('tickets'); // 'tickets' | 'inspections' | 'reports' | 'settings'
  const activeTab = propActiveTab !== undefined ? propActiveTab : localActiveTab;
  const setActiveTab = propSetActiveTab !== undefined ? propSetActiveTab : setLocalActiveTab;
  const [metrics, setMetrics] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [plumbers, setPlumbers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters for Tickets
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [blockFilter, setBlockFilter] = useState('all');
  const [overdueOnly, setOverdueOnly] = useState(false);

  // Monthly Inspections Oversight
  const [inspections, setInspections] = useState([]);
  const [inspectionStats, setInspectionStats] = useState(null);
  const [inspectionStatusFilter, setInspectionStatusFilter] = useState('all');
  const [inspectionSearch, setInspectionSearch] = useState('');
  const [generatingInspections, setGeneratingInspections] = useState(false);
  const [inspectionsSuccess, setInspectionsSuccess] = useState('');
  const [selectedInspectionModal, setSelectedInspectionModal] = useState(null);

  // Details Modal
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [reassignPlumberId, setReassignPlumberId] = useState('');
  const [reassigning, setReassigning] = useState(false);
  const [reassignSuccess, setReassignSuccess] = useState('');
  const [reassignError, setReassignError] = useState('');

  // Monthly Report
  const [monthlyData, setMonthlyData] = useState(null);
  const [selectedReportMonth, setSelectedReportMonth] = useState('');
  const [loadingReport, setLoadingReport] = useState(false);

  // Settings
  const [settingsForm, setSettingsForm] = useState({
    deadline_burst_hours: '2',
    deadline_steady_hours: '24',
    deadline_drip_hours: '72',
    rate_burst_lph: '500',
    rate_steady_lph: '60',
    rate_drip_lph: '5'
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState('');

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [dashMetrics, ticketList, plumberList, configData, inspData, inspStats] = await Promise.all([
        getAdminDashboard(),
        getAdminTickets(),
        getPlumbers(),
        getSettings(),
        getInspections().catch(() => ({ inspections: [] })),
        getInspectionStats().catch(() => null)
      ]);
      setMetrics(dashMetrics);
      setTickets(ticketList);
      setPlumbers(plumberList);
      setInspections(inspData.inspections || []);
      setInspectionStats(inspStats);
      if (configData.settings) {
        setSettingsForm(prev => ({
          ...prev,
          ...configData.settings
        }));
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [virtualTime]);

  useEffect(() => {
    if (activeTab === 'reports') {
      loadMonthlyReport();
    }
  }, [activeTab, selectedReportMonth]);

  const loadMonthlyReport = async () => {
    try {
      setLoadingReport(true);
      const data = await getMonthlyReport(selectedReportMonth);
      setMonthlyData(data);
      if (!selectedReportMonth && data.month) {
        setSelectedReportMonth(data.month);
      }
    } catch (err) {
      console.error('Failed to load monthly report:', err);
    } finally {
      setLoadingReport(false);
    }
  };

  const handleOpenDetails = (ticket) => {
    setSelectedTicket(ticket);
    setReassignPlumberId(ticket.assigned_plumber_id ? String(ticket.assigned_plumber_id) : '');
    setReassignSuccess('');
    setReassignError('');
  };

  const handleReassign = async (e) => {
    e.preventDefault();
    if (!selectedTicket || !reassignPlumberId) return;

    setReassigning(true);
    setReassignSuccess('');
    setReassignError('');

    try {
      const res = await reassignPlumber(selectedTicket.id, parseInt(reassignPlumberId, 10));
      setReassignSuccess(res.message);
      await loadDashboardData();
      setSelectedTicket(prev => ({
        ...prev,
        assigned_plumber_id: res.assigned_plumber_id,
        plumber_name: res.plumber_name,
        status: res.status
      }));
    } catch (err) {
      setReassignError(err.message || 'Failed to reassign plumber.');
    } finally {
      setReassigning(false);
    }
  };

  const handleGenerateInspections = async () => {
    setGeneratingInspections(true);
    setInspectionsSuccess('');
    try {
      const res = await generateInspections();
      setInspectionsSuccess(res.message);
      await loadDashboardData();
      setTimeout(() => setInspectionsSuccess(''), 3000);
    } catch (err) {
      alert(err.message || 'Failed to generate inspections.');
    } finally {
      setGeneratingInspections(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSuccess('');
    try {
      await updateSettings(settingsForm);
      setSettingsSuccess('Settings saved successfully!');
      setTimeout(() => setSettingsSuccess(''), 3000);
    } catch (err) {
      alert(err.message || 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  // Filtered Tickets
  const filteredTickets = tickets.filter(t => {
    const matchesSearch = 
      t.ticket_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.location_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.block.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.user_note && t.user_note.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const matchesSeverity = severityFilter === 'all' || t.severity === severityFilter;
    const matchesBlock = blockFilter === 'all' || t.block === blockFilter;
    const matchesOverdue = !overdueOnly || t.is_overdue;

    return matchesSearch && matchesStatus && matchesSeverity && matchesBlock && matchesOverdue;
  });

  // Filtered Monthly Checks
  const filteredInspections = inspections.filter(insp => {
    const matchesSearch = 
      insp.location_name.toLowerCase().includes(inspectionSearch.toLowerCase()) ||
      insp.block.toLowerCase().includes(inspectionSearch.toLowerCase()) ||
      (insp.plumber_name && insp.plumber_name.toLowerCase().includes(inspectionSearch.toLowerCase()));

    const matchesStatus = inspectionStatusFilter === 'all' || insp.status === inspectionStatusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-700 to-purple-500 text-white flex items-center justify-center flex-shrink-0 shadow-lg shadow-purple-600/20">
            <Shield className="w-8 h-8" />
          </div>
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-purple-700">
              Campus Estate Management
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Admin Water Dashboard
            </h1>
            <div className="text-xs text-slate-500 mt-0.5">
              Live oversight of campus leaks, plumber assignments, and water conservation
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="md"
            icon={Building2}
            onClick={onNavigateToLocations}
          >
            Locations & QR Codes
          </Button>
        </div>
      </div>

      {/* 5 KPI Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-8">
        {/* 1. Open Leaks */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
            Open Leaks
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black text-slate-900">
              {metrics ? metrics.openLeaks : 0}
            </span>
            <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded">
              Active
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            Reported, assigned, or in progress
          </div>
        </div>

        {/* 2. Overdue */}
        <div className={`p-5 rounded-3xl border shadow-sm flex flex-col justify-between transition ${
          metrics && metrics.overdueCount > 0
            ? 'bg-rose-50 border-rose-300 text-rose-950 shadow-rose-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}>
          <div className="text-xs font-bold uppercase tracking-wider mb-1 text-slate-500">
            Overdue Leaks
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-3xl sm:text-4xl font-black ${
              metrics && metrics.overdueCount > 0 ? 'text-rose-600' : 'text-slate-900'
            }`}>
              {metrics ? metrics.overdueCount : 0}
            </span>
            {metrics && metrics.overdueCount > 0 && (
              <span className="text-xs font-extrabold text-white bg-rose-600 px-2 py-0.5 rounded-full animate-pulse">
                Past Deadline
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            Target fix time exceeded
          </div>
        </div>

        {/* 3. Fixed This Month */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
            Fixed This Month
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black text-emerald-600">
              {metrics ? metrics.fixedThisMonth : 0}
            </span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
              Resolved
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            Repaired & verified
          </div>
        </div>

        {/* 4. Average Fix Time */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
            Average Fix Time
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black text-slate-900">
              {metrics && metrics.averageFixTimeHours !== null ? `${metrics.averageFixTimeHours}h` : '—'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            From report to completion
          </div>
        </div>

        {/* 5. Estimated Water Wasted */}
        <div className="bg-sky-50 p-5 rounded-3xl border border-sky-200 shadow-sm flex flex-col justify-between col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-bold text-sky-800 uppercase tracking-wider mb-1">
            <span>Water Wasted</span>
            <span className="text-[10px] bg-sky-200 text-sky-900 px-1.5 py-0.2 rounded font-semibold">
              approximate
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl sm:text-4xl font-black text-sky-950">
              ~{metrics ? metrics.totalWaterWastedLitres : 0}
            </span>
            <span className="text-sm font-bold text-sky-800">Litres</span>
          </div>
          <div className="text-[11px] text-sky-700 mt-2">
            Drip 5 / Steady 60 / Burst 500 L/h
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 mb-6 gap-2 sm:gap-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('tickets')}
          className={`pb-3 px-2 font-bold text-sm sm:text-base border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'tickets'
              ? 'border-purple-600 text-purple-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Droplet className="w-4 h-4 text-purple-600" />
          <span>All Leaks & Tasks</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 font-bold">
            {tickets.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('inspections')}
          className={`pb-3 px-2 font-bold text-sm sm:text-base border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'inspections'
              ? 'border-purple-600 text-purple-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ClipboardCheck className="w-4 h-4 text-purple-600" />
          <span>Monthly Checks</span>
          {inspectionStats && inspectionStats.pending > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500 text-white font-bold">
              {inspectionStats.pending}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`pb-3 px-2 font-bold text-sm sm:text-base border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'reports'
              ? 'border-purple-600 text-purple-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4 text-purple-600" />
          <span>Monthly Reports & Print</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`pb-3 px-2 font-bold text-sm sm:text-base border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'settings'
              ? 'border-purple-600 text-purple-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <SettingsIcon className="w-4 h-4 text-purple-600" />
          <span>Settings & Time Controls</span>
        </button>
      </div>

      {/* TAB 1: ALL LEAKS TABLE */}
      {activeTab === 'tickets' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ticket code, location, or reporter note..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="reported">Reported</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="fixed">Fixed</option>
                <option value="closed">Closed</option>
              </select>

              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:outline-none"
              >
                <option value="all">All Severities</option>
                <option value="drip">Small Drip</option>
                <option value="steady">Steady Leak</option>
                <option value="burst">Burst Pipe</option>
              </select>

              <select
                value={blockFilter}
                onChange={(e) => setBlockFilter(e.target.value)}
                className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:outline-none"
              >
                <option value="all">All Blocks</option>
                <option value="Engineering Block">Engineering Block</option>
                <option value="Science Block">Science Block</option>
                <option value="Hostel Block A">Hostel Block A</option>
                <option value="Admin & Utility Block">Admin & Utility Block</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <label className="flex items-center gap-2 cursor-pointer select-none font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={overdueOnly}
                  onChange={(e) => setOverdueOnly(e.target.checked)}
                  className="w-4 h-4 text-rose-600 rounded focus:ring-rose-500"
                />
                <span className={overdueOnly ? 'text-rose-600' : ''}>Show Overdue Leaks Only</span>
              </label>

              <span className="text-slate-400 font-medium">
                Showing {filteredTickets.length} of {tickets.length} total tickets
              </span>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="bg-white rounded-3xl p-8 border border-slate-200 animate-pulse h-64"></div>
          ) : filteredTickets.length === 0 ? (
            <EmptyState
              icon={Droplet}
              title="No leaks reported yet"
              message={
                tickets.length === 0
                  ? "Campus water infrastructure is running smoothly with zero leak reports in the database."
                  : "No tickets match your active search or filters. Try resetting the filters."
              }
            />
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">Ticket</th>
                      <th className="py-3.5 px-4">Location</th>
                      <th className="py-3.5 px-4">Severity</th>
                      <th className="py-3.5 px-4">Assigned Plumber</th>
                      <th className="py-3.5 px-4">Status & Deadline</th>
                      <th className="py-3.5 px-4">Water Wasted</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTickets.map(t => {
                      const isOverdue = t.is_overdue;
                      return (
                        <tr
                          key={t.id}
                          className={`hover:bg-slate-50/80 transition ${
                            isOverdue ? 'bg-rose-50/30' : ''
                          }`}
                        >
                          <td className="py-3.5 px-4">
                            <span className="font-mono font-bold text-slate-900 block">
                              {t.ticket_number}
                            </span>
                            {t.is_repeat_leak && (
                              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                Repeat Leak ({t.past_ticket_count}x)
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 block leading-tight">
                              {t.location_name}
                            </span>
                            <span className="text-slate-400 text-xs">
                              {t.block} • {t.floor}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${
                              t.severity === 'burst'
                                ? 'bg-rose-100 text-rose-800'
                                : t.severity === 'steady'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}>
                              {t.severity}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-slate-800 block">
                              {t.plumber_name || 'Unassigned'}
                            </span>
                            <button
                              onClick={() => handleOpenDetails(t)}
                              className="text-[11px] text-purple-700 hover:text-purple-900 font-bold underline"
                            >
                              Reassign
                            </button>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full inline-block mb-1 ${
                              isOverdue
                                ? 'bg-rose-600 text-white font-black'
                                : t.status === 'closed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : t.status === 'fixed'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {isOverdue ? 'Overdue • ' : ''}
                              {t.status.replace('_', ' ')}
                            </span>
                            <span className="text-[11px] text-slate-400 block font-mono">
                              Due: {new Date(t.deadline_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 block">
                              ~{t.water_wasted?.litres || 0} L
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {t.water_wasted?.hoursOpen}h open
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              icon={Eye}
                              onClick={() => handleOpenDetails(t)}
                            >
                              Details
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MONTHLY CHECKS OVERSIGHT (PHASE 5) */}
      {activeTab === 'inspections' && (
        <div className="space-y-6">
          {/* Header & Stats Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-slate-900">
                Monthly Campus Inspections
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Overview of routine monthly preventive maintenance checks: Pending, Done, and Overdue
              </p>
            </div>

            <Button
              variant="outline"
              size="md"
              icon={RefreshCw}
              loading={generatingInspections}
              onClick={handleGenerateInspections}
            >
              Generate Monthly Checks
            </Button>
          </div>

          {inspectionsSuccess && (
            <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-bold border border-emerald-200">
              {inspectionsSuccess}
            </div>
          )}

          {/* Stats KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
              <span className="text-xs font-bold text-slate-400 uppercase">Pending</span>
              <span className="text-2xl font-black text-amber-600 block mt-1">
                {inspectionStats ? inspectionStats.pending : 0}
              </span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
              <span className="text-xs font-bold text-slate-400 uppercase">Done</span>
              <span className="text-2xl font-black text-emerald-600 block mt-1">
                {inspectionStats ? inspectionStats.done : 0}
              </span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
              <span className="text-xs font-bold text-slate-400 uppercase">Overdue</span>
              <span className={`text-2xl font-black block mt-1 ${
                inspectionStats && inspectionStats.overdue > 0 ? 'text-rose-600' : 'text-slate-900'
              }`}>
                {inspectionStats ? inspectionStats.overdue : 0}
              </span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
              <span className="text-xs font-bold text-slate-400 uppercase">Defects Detected</span>
              <span className="text-2xl font-black text-rose-600 block mt-1">
                {inspectionStats ? inspectionStats.leaksFound : 0}
              </span>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inspectionSearch}
                onChange={(e) => setInspectionSearch(e.target.value)}
                placeholder="Search location or plumber..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {['all', 'pending', 'overdue', 'done'].map(st => (
                <button
                  key={st}
                  onClick={() => setInspectionStatusFilter(st)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold capitalize transition ${
                    inspectionStatusFilter === st
                      ? 'bg-purple-700 text-white shadow-sm'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          {filteredInspections.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No monthly checks found"
              message="No monthly inspection check tasks found for this view."
            />
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Assigned Plumber</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Inspection Result</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInspections.map(insp => {
                      const isOverdue = insp.status === 'overdue';
                      const isDone = insp.status === 'done';

                      return (
                        <tr key={insp.id} className={isOverdue ? 'bg-rose-50/20' : ''}>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 block">{insp.location_name}</span>
                            <span className="text-slate-400 text-xs">{insp.block} • {insp.floor}</span>
                          </td>

                          <td className="py-3.5 px-4 font-semibold text-slate-800">
                            {insp.plumber_name || 'Unassigned'}
                          </td>

                          <td className="py-3.5 px-4 text-xs font-mono">
                            <span className={isOverdue ? 'text-rose-600 font-bold' : 'text-slate-700'}>
                              {new Date(insp.due_date).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${
                              isDone
                                ? 'bg-emerald-100 text-emerald-800'
                                : isOverdue
                                ? 'bg-rose-600 text-white font-black'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {insp.status}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            {isDone ? (
                              insp.is_leak_found ? (
                                <span className="text-xs font-bold text-rose-700 flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  <span>Leak Detected (Ticket #{insp.created_ticket_number})</span>
                                </span>
                              ) : (
                                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Passed Inspection (No leaks)</span>
                                </span>
                              )
                            ) : (
                              <span className="text-xs text-slate-400">Awaiting Plumber</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            {isDone && (
                              <Button
                                variant="outline"
                                size="sm"
                                icon={Eye}
                                onClick={() => setSelectedInspectionModal(insp)}
                              >
                                View Results
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MONTHLY REPORTS */}
      {activeTab === 'reports' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                Monthly Water Conservation Report
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Comprehensive summary of leaks reported, fixed, and water saved
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="month"
                value={selectedReportMonth}
                onChange={(e) => setSelectedReportMonth(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
              />
              <Button
                variant="primary"
                size="md"
                icon={Printer}
                onClick={() => window.print()}
              >
                Print Report
              </Button>
            </div>
          </div>

          {loadingReport ? (
            <div className="h-48 animate-pulse bg-slate-50 rounded-2xl"></div>
          ) : !monthlyData || monthlyData.summary.totalReported === 0 ? (
            <EmptyState
              icon={FileText}
              title="No reports this month"
              message={`No leaks have been recorded in ${selectedReportMonth || 'this month'}. Great water infrastructure health!`}
            />
          ) : (
            <div className="space-y-8">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                  <span className="text-xs font-bold text-slate-400 uppercase">Total Reported</span>
                  <span className="text-2xl font-black text-slate-900 block mt-1">
                    {monthlyData.summary.totalReported}
                  </span>
                </div>
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 text-center">
                  <span className="text-xs font-bold text-emerald-700 uppercase">Fixed Leaks</span>
                  <span className="text-2xl font-black text-emerald-800 block mt-1">
                    {monthlyData.summary.totalFixed}
                  </span>
                </div>
                <div className="p-4 bg-sky-50 rounded-2xl border border-sky-100 text-center">
                  <span className="text-xs font-bold text-sky-700 uppercase">Fix Rate</span>
                  <span className="text-2xl font-black text-sky-900 block mt-1">
                    {monthlyData.summary.fixRatePercentage}%
                  </span>
                </div>
                <div className="p-4 bg-sky-50 rounded-2xl border border-sky-100 text-center">
                  <span className="text-xs font-bold text-sky-700 uppercase">Water Loss (approx)</span>
                  <span className="text-2xl font-black text-sky-950 block mt-1">
                    ~{monthlyData.summary.totalWaterWastedLitres} L
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-base font-extrabold text-slate-900 mb-3">
                  Campus Block Breakdown
                </h3>
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[11px]">
                      <tr>
                        <th className="py-2.5 px-4 text-left">Campus Block</th>
                        <th className="py-2.5 px-4 text-center">Reported</th>
                        <th className="py-2.5 px-4 text-center">Fixed</th>
                        <th className="py-2.5 px-4 text-right">Approx. Water Wasted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Object.entries(monthlyData.blockBreakdown).map(([blk, data]) => (
                        <tr key={blk}>
                          <td className="py-3 px-4 font-bold text-slate-900">{blk}</td>
                          <td className="py-3 px-4 text-center">{data.reported}</td>
                          <td className="py-3 px-4 text-center text-emerald-700 font-bold">{data.fixed}</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-800">~{data.waterWastedLitres} L</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="text-base font-extrabold text-slate-900 mb-3">
                  Severity Distribution
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                    <span className="text-xs font-bold text-slate-500 uppercase">Small Drip</span>
                    <span className="text-xl font-black text-slate-900 block mt-1">
                      {monthlyData.severityBreakdown.drip || 0}
                    </span>
                  </div>
                  <div className="p-4 bg-sky-50 rounded-2xl border border-sky-200 text-center">
                    <span className="text-xs font-bold text-sky-700 uppercase">Steady Leak</span>
                    <span className="text-xl font-black text-sky-900 block mt-1">
                      {monthlyData.severityBreakdown.steady || 0}
                    </span>
                  </div>
                  <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 text-center">
                    <span className="text-xs font-bold text-rose-700 uppercase">Burst Pipe</span>
                    <span className="text-xl font-black text-rose-700 block mt-1">
                      {monthlyData.severityBreakdown.burst || 0}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SETTINGS & TIME CONTROLS */}
      {activeTab === 'settings' && (
        <div className="max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-8">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              System Configuration & Virtual Time
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Adjust deadline SLAs, water loss flow rates, and demo time logic
            </p>
          </div>

          {settingsSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold rounded-2xl flex items-center gap-2">
              <Check className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <span>{settingsSuccess}</span>
            </div>
          )}

          <div className="p-5 bg-slate-900 text-white rounded-2xl">
            <span className="text-xs font-extrabold uppercase tracking-wider text-sky-400 block mb-1">
              Virtual Demo Clock Engine
            </span>
            <div className="font-mono text-xl sm:text-2xl font-black text-white mb-2">
              {formattedTime}
            </div>
            {offsetHours > 0 && (
              <div className="text-xs text-amber-300 font-semibold mb-4">
                Active simulated offset: +{offsetHours} hours
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="md"
                icon={FastForward}
                disabled={isUpdating}
                onClick={() => skipAhead(24)}
              >
                Skip ahead 24 hours
              </Button>
              {offsetHours > 0 && (
                <Button
                  variant="outline"
                  size="md"
                  disabled={isUpdating}
                  onClick={resetTimeToNow}
                  className="!text-white !border-slate-700 hover:!bg-slate-800"
                >
                  Reset Clock to Real Time
                </Button>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-6">
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 mb-3">
                Target Fix Deadlines (Hours)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Burst Pipe
                  </label>
                  <input
                    type="number"
                    value={settingsForm.deadline_burst_hours}
                    onChange={(e) => setSettingsForm({ ...settingsForm, deadline_burst_hours: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Default: 2 hrs</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Steady Leak
                  </label>
                  <input
                    type="number"
                    value={settingsForm.deadline_steady_hours}
                    onChange={(e) => setSettingsForm({ ...settingsForm, deadline_steady_hours: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Default: 24 hrs</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Small Drip
                  </label>
                  <input
                    type="number"
                    value={settingsForm.deadline_drip_hours}
                    onChange={(e) => setSettingsForm({ ...settingsForm, deadline_drip_hours: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Default: 72 hrs</span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 mb-3">
                Water Loss Rates (Litres / Hour)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Burst Pipe Rate
                  </label>
                  <input
                    type="number"
                    value={settingsForm.rate_burst_lph}
                    onChange={(e) => setSettingsForm({ ...settingsForm, rate_burst_lph: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Default: 500 L/h</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Steady Leak Rate
                  </label>
                  <input
                    type="number"
                    value={settingsForm.rate_steady_lph}
                    onChange={(e) => setSettingsForm({ ...settingsForm, rate_steady_lph: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Default: 60 L/h</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Small Drip Rate
                  </label>
                  <input
                    type="number"
                    value={settingsForm.rate_drip_lph}
                    onChange={(e) => setSettingsForm({ ...settingsForm, rate_drip_lph: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                    required
                  />
                  <span className="text-[10px] text-slate-400">Default: 5 L/h</span>
                </div>
              </div>
            </div>

            <Button
              variant="primary"
              size="lg"
              type="submit"
              icon={Save}
              loading={savingSettings}
            >
              Save Configuration
            </Button>
          </form>
        </div>
      )}

      {/* INSPECTION RESULTS MODAL */}
      {selectedInspectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-purple-50 border-b border-purple-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
                  Inspection Record
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  {selectedInspectionModal.location_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedInspectionModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl flex justify-between">
                <span>Completed by Plumber:</span>
                <span className="font-bold text-slate-900">{selectedInspectionModal.plumber_name}</span>
              </div>

              {selectedInspectionModal.checklist_data && (
                <div className="space-y-2">
                  <span className="font-bold uppercase text-slate-400 block">Checklist Answers:</span>
                  <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 border border-slate-200">
                    <div className="flex justify-between">
                      <span>Taps & Valves Shutting:</span>
                      <span className="font-bold">{selectedInspectionModal.checklist_data.taps_shutting ? '✓ Yes' : '✗ No'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pipework Dry:</span>
                      <span className="font-bold">{selectedInspectionModal.checklist_data.pipes_dry ? '✓ Yes' : '✗ No'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Drainage Free:</span>
                      <span className="font-bold">{selectedInspectionModal.checklist_data.drain_flowing ? '✓ Yes' : '✗ No'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pressure Normal:</span>
                      <span className="font-bold">{selectedInspectionModal.checklist_data.pressure_normal ? '✓ Yes' : '✗ No'}</span>
                    </div>
                    <div className="flex justify-between font-bold pt-1 border-t border-slate-200 text-rose-700">
                      <span>Leak Detected:</span>
                      <span>{selectedInspectionModal.is_leak_found ? 'YES (Defect Found)' : 'NO'}</span>
                    </div>
                  </div>
                </div>
              )}

              {selectedInspectionModal.notes && (
                <div>
                  <span className="font-bold uppercase text-slate-400 block mb-1">Plumber Notes:</span>
                  <div className="p-3 bg-amber-50 text-amber-900 rounded-xl border border-amber-200">
                    {selectedInspectionModal.notes}
                  </div>
                </div>
              )}

              {selectedInspectionModal.photo_url && (
                <div>
                  <span className="font-bold uppercase text-slate-400 block mb-1">Photo Proof:</span>
                  <img
                    src={selectedInspectionModal.photo_url}
                    alt="Inspection"
                    className="w-full h-44 object-cover rounded-xl border border-slate-200"
                  />
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <Button
                variant="outline"
                size="md"
                onClick={() => setSelectedInspectionModal(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* TICKET DETAILS MODAL */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-purple-50 border-b border-purple-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
                  Ticket Inspector
                </span>
                <h3 className="text-xl font-black text-slate-900 font-mono">
                  #{selectedTicket.ticket_number}
                </h3>
              </div>
              <button
                onClick={() => setSelectedTicket(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {selectedTicket.is_overdue && (
                <div className="p-3 bg-rose-600 text-white rounded-xl text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>ATTENTION: THIS TICKET IS OVERDUE</span>
                </div>
              )}

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  Reassign Plumber
                </span>
                {reassignSuccess && (
                  <div className="mb-3 p-2.5 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    <span>{reassignSuccess}</span>
                  </div>
                )}
                {reassignError && (
                  <div className="mb-3 p-2.5 bg-rose-100 text-rose-800 text-xs font-bold rounded-xl">
                    {reassignError}
                  </div>
                )}
                <form onSubmit={handleReassign} className="flex gap-2">
                  <select
                    value={reassignPlumberId}
                    onChange={(e) => setReassignPlumberId(e.target.value)}
                    className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">-- Choose Plumber --</option>
                    {plumbers.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.phone})
                      </option>
                    ))}
                  </select>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={reassigning}
                  >
                    Reassign
                  </Button>
                </form>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  Timeline Progression
                </span>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500">Reported At:</span>
                    <span className="font-mono font-bold text-slate-800">
                      {new Date(selectedTicket.reported_at).toLocaleString()}
                    </span>
                  </div>
                  {selectedTicket.work_started_at && (
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Work Started:</span>
                      <span className="font-mono font-bold text-slate-800">
                        {new Date(selectedTicket.work_started_at).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {selectedTicket.marked_fixed_at && (
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Marked Fixed:</span>
                      <span className="font-mono font-bold text-slate-800">
                        {new Date(selectedTicket.marked_fixed_at).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {selectedTicket.closed_at && (
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">User Verified & Closed:</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {new Date(selectedTicket.closed_at).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-500 block mb-1">User Note:</span>
                  <p className="italic text-slate-800">{selectedTicket.user_note || 'No note provided'}</p>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                  <span className="font-bold text-amber-800 block mb-1">Plumber Note:</span>
                  <p className="italic text-amber-950">{selectedTicket.plumber_note || 'No note provided'}</p>
                </div>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  Photos
                </span>
                <div className="grid grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-2xl p-2 bg-slate-50 text-center">
                    <span className="text-xs font-bold text-slate-600 block mb-1">
                      Before Photo (User)
                    </span>
                    {selectedTicket.before_photo_url ? (
                      <img
                        src={selectedTicket.before_photo_url}
                        alt="Before leak"
                        className="w-full h-36 object-cover rounded-xl"
                      />
                    ) : (
                      <div className="h-36 flex items-center justify-center text-xs text-slate-400">
                        No photo uploaded
                      </div>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-2xl p-2 bg-emerald-50 text-center">
                    <span className="text-xs font-bold text-emerald-800 block mb-1">
                      After Photo (Plumber)
                    </span>
                    {selectedTicket.after_photo_url ? (
                      <img
                        src={selectedTicket.after_photo_url}
                        alt="After repair"
                        className="w-full h-36 object-cover rounded-xl"
                      />
                    ) : (
                      <div className="h-36 flex items-center justify-center text-xs text-emerald-600">
                        Awaiting plumber photo
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setSelectedTicket(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
