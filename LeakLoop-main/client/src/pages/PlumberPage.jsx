import React, { useState, useEffect } from 'react';
import { 
  Wrench, 
  Clock, 
  AlertTriangle, 
  CheckCircle, 
  Camera, 
  MapPin, 
  Play, 
  Check, 
  Upload, 
  Bell, 
  ClipboardCheck, 
  Droplet, 
  RotateCcw, 
  Filter, 
  Image as ImageIcon,
  ChevronRight,
  ExternalLink,
  Calendar,
  X
} from 'lucide-react';
import { 
  getPlumberTasks, 
  startPlumberWork, 
  uploadPlumberAfterPhoto, 
  markPlumberFixed,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getInspections,
  submitInspection
} from '../api';
import { useAuth } from '../context/AuthContext';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';

export default function PlumberPage({ onNavigateToTrack, activeTab: propActiveTab, setActiveTab: propSetActiveTab }) {
  const { user } = useAuth();
  const [localActiveTab, setLocalActiveTab] = useState('tasks'); // 'tasks' | 'notifications' | 'monthly'
  const activeTab = propActiveTab !== undefined ? propActiveTab : localActiveTab;
  const setActiveTab = propSetActiveTab !== undefined ? propSetActiveTab : setLocalActiveTab;
  const [tasks, setTasks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [taskFilter, setTaskFilter] = useState('all');

  // Monthly Inspections State
  const [inspections, setInspections] = useState([]);
  const [inspectionFilter, setInspectionFilter] = useState('all');
  const [activeInspectionModal, setActiveInspectionModal] = useState(null);
  const [checklist, setChecklist] = useState({
    taps_shutting: true,
    pipes_dry: true,
    drain_flowing: true,
    pressure_normal: true,
    leak_detected: false
  });
  const [inspectionSeverity, setInspectionSeverity] = useState('steady');
  const [inspectionNotes, setInspectionNotes] = useState('');
  const [inspectionPhotoFile, setInspectionPhotoFile] = useState(null);
  const [inspectionPhotoPreview, setInspectionPhotoPreview] = useState(null);
  const [submittingInspection, setSubmittingInspection] = useState(false);

  // Action states
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  // After-photo modal state
  const [uploadModalTask, setUploadModalTask] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [plumberNote, setPlumberNote] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [taskList, notifData, inspData] = await Promise.all([
        getPlumberTasks(),
        getNotifications().catch(() => ({ notifications: [], unreadCount: 0 })),
        getInspections().catch(() => ({ inspections: [] }))
      ]);
      setTasks(taskList);
      setNotifications(notifData.notifications || []);
      setUnreadNotifCount(notifData.unreadCount || 0);
      setInspections(inspData.inspections || []);
    } catch (err) {
      console.error('Failed to load plumber data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Task Actions
  const handleStartWork = async (taskId) => {
    setActionLoadingId(taskId);
    setActionError('');
    setActionSuccess('');
    try {
      await startPlumberWork(taskId);
      setActionSuccess('Work marked as started!');
      await loadData();
    } catch (err) {
      setActionError(err.message || 'Failed to start work.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenPhotoModal = (task) => {
    setUploadModalTask(task);
    setPhotoFile(null);
    setPhotoPreview(task.after_photo_url || null);
    setPlumberNote(task.plumber_note || '');
    setActionError('');
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setPhotoPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitAfterPhoto = async (e) => {
    e.preventDefault();
    if (!photoFile && !uploadModalTask.after_photo_url) {
      setActionError('Please select a photo proof of the completed repair.');
      return;
    }

    setUploading(true);
    setActionError('');

    try {
      const formData = new FormData();
      if (photoFile) formData.append('photo', photoFile);
      if (plumberNote.trim()) formData.append('plumber_note', plumberNote.trim());

      await uploadPlumberAfterPhoto(uploadModalTask.id, formData);
      setUploadModalTask(null);
      setActionSuccess('Repair proof photo saved! You can now mark the task fixed.');
      await loadData();
    } catch (err) {
      setActionError(err.message || 'Failed to upload photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleMarkFixed = async (task) => {
    if (!task.after_photo_url) {
      setActionError('Upload After-Photo is required before marking a leak as fixed.');
      return;
    }

    setActionLoadingId(task.id);
    setActionError('');
    setActionSuccess('');

    try {
      await markPlumberFixed(task.id);
      setActionSuccess('Leak marked as fixed! Awaiting campus user verification.');
      await loadData();
    } catch (err) {
      setActionError(err.message || 'Failed to mark as fixed.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReadNotification = async (notifId) => {
    try {
      await markNotificationRead(notifId);
      setNotifications(prev => prev.map(n => n.id === notifId ? { ...n, is_read: 1 } : n));
      setUnreadNotifCount(c => Math.max(0, c - 1));
    } catch (err) {
      // ignore
    }
  };

  const handleReadAllNotifications = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      setUnreadNotifCount(0);
    } catch (err) {
      // ignore
    }
  };

  // Monthly Check Inspection Modal Handling
  const handleOpenInspection = (insp) => {
    setActiveInspectionModal(insp);
    setChecklist({
      taps_shutting: true,
      pipes_dry: true,
      drain_flowing: true,
      pressure_normal: true,
      leak_detected: false
    });
    setInspectionSeverity('steady');
    setInspectionNotes('');
    setInspectionPhotoFile(null);
    setInspectionPhotoPreview(insp.photo_url || null);
    setActionError('');
  };

  const handleInspectionPhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setInspectionPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setInspectionPhotoPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitInspection = async (e) => {
    e.preventDefault();
    if (!activeInspectionModal) return;

    setSubmittingInspection(true);
    setActionError('');
    setActionSuccess('');

    try {
      const formData = new FormData();
      formData.append('checklist_data', JSON.stringify(checklist));
      formData.append('is_leak_found', checklist.leak_detected ? '1' : '0');
      if (checklist.leak_detected) {
        formData.append('leak_severity', inspectionSeverity);
      }
      if (inspectionNotes.trim()) {
        formData.append('notes', inspectionNotes.trim());
      }
      if (inspectionPhotoFile) {
        formData.append('photo', inspectionPhotoFile);
      }

      const res = await submitInspection(activeInspectionModal.id, formData);
      setActiveInspectionModal(null);
      setActionSuccess(res.message);
      await loadData();
    } catch (err) {
      setActionError(err.message || 'Failed to submit inspection.');
    } finally {
      setSubmittingInspection(false);
    }
  };

  // Filter Tasks
  const filteredTasks = tasks.filter(task => {
    if (taskFilter === 'active') return ['assigned', 'in_progress'].includes(task.status);
    if (taskFilter === 'overdue') return task.is_overdue;
    if (taskFilter === 'fixed') return ['fixed', 'closed'].includes(task.status);
    return true;
  });

  // Filter Inspections
  const filteredInspections = inspections.filter(insp => {
    if (inspectionFilter === 'pending') return insp.status === 'pending';
    if (inspectionFilter === 'done') return insp.status === 'done';
    if (inspectionFilter === 'overdue') return insp.status === 'overdue';
    return true;
  });

  const activeCount = tasks.filter(t => ['assigned', 'in_progress'].includes(t.status)).length;
  const overdueCount = tasks.filter(t => t.is_overdue).length;
  const pendingInspectionsCount = inspections.filter(i => i.status === 'pending' || i.status === 'overdue').length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Plumber Header */}
      <div className="bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-amber-600/20 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0 shadow-inner">
              <Wrench className="w-8 h-8 text-white" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider font-extrabold text-amber-200">
                Plumber Work Station
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {user?.name || 'Campus Plumber'}
              </h1>
              <div className="text-xs text-amber-100 mt-0.5">
                {user?.phone || 'Campus Maintenance Team'}
              </div>
            </div>
          </div>

          {/* Quick Stats Badges */}
          <div className="flex items-center gap-2">
            <div className="bg-black/20 backdrop-blur-sm px-4 py-2.5 rounded-2xl text-center">
              <div className="text-xl font-black">{activeCount}</div>
              <div className="text-[10px] uppercase font-bold text-amber-200">Active Tasks</div>
            </div>
            <div className={`px-4 py-2.5 rounded-2xl text-center ${
              overdueCount > 0 ? 'bg-rose-500 text-white font-black' : 'bg-black/20 text-amber-100'
            }`}>
              <div className="text-xl font-black">{overdueCount}</div>
              <div className="text-[10px] uppercase font-bold">Overdue</div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 mb-6 gap-2 sm:gap-4 overflow-x-auto">
        <button
          onClick={() => setActiveTab('tasks')}
          className={`pb-3 px-3 font-bold text-sm sm:text-base border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'tasks'
              ? 'border-amber-600 text-amber-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Wrench className="w-4 h-4" />
          <span>My Tasks</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 font-bold">
            {tasks.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('monthly')}
          className={`pb-3 px-3 font-bold text-sm sm:text-base border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'monthly'
              ? 'border-amber-600 text-amber-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Monthly Check</span>
          {pendingInspectionsCount > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500 text-white font-bold">
              {pendingInspectionsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('notifications')}
          className={`pb-3 px-3 font-bold text-sm sm:text-base border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'notifications'
              ? 'border-amber-600 text-amber-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Notifications</span>
          {unreadNotifCount > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-rose-500 text-white font-bold animate-pulse">
              {unreadNotifCount}
            </span>
          )}
        </button>
      </div>

      {/* Success / Error Messages */}
      {actionSuccess && (
        <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold rounded-2xl flex items-center gap-2 animate-in fade-in">
          <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold rounded-2xl flex items-center gap-2 animate-in fade-in">
          <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* TAB 1: MY TASKS */}
      {activeTab === 'tasks' && (
        <div>
          {/* Filter Pills */}
          <div className="flex items-center justify-between gap-2 mb-6">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {[
                { id: 'all', label: 'All Tasks' },
                { id: 'active', label: 'Active' },
                { id: 'overdue', label: 'Overdue' },
                { id: 'fixed', label: 'Fixed & Closed' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setTaskFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    taskFilter === f.id
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <span className="text-xs text-slate-400 font-semibold whitespace-nowrap hidden sm:inline">
              Sorted by earliest deadline
            </span>
          </div>

          {/* Task List */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(n => (
                <div key={n} className="bg-white rounded-3xl p-6 border border-slate-200 animate-pulse h-48"></div>
              ))}
            </div>
          ) : filteredTasks.length === 0 ? (
            <EmptyState
              icon={Wrench}
              title="No tasks assigned"
              message={
                taskFilter === 'all'
                  ? 'Great job! You have no leak maintenance tasks on your roster.'
                  : `No tasks found matching the "${taskFilter}" filter.`
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredTasks.map(task => {
                const isOverdue = task.is_overdue;
                const isAssigned = task.status === 'assigned';
                const isInProgress = task.status === 'in_progress';
                const isFixed = task.status === 'fixed';
                const isClosed = task.status === 'closed';

                return (
                  <div
                    key={task.id}
                    className={`bg-white rounded-3xl p-6 border-2 transition shadow-sm ${
                      isOverdue
                        ? 'border-rose-400 bg-rose-50/20 shadow-rose-100'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {/* Overdue Alert Bar */}
                    {isOverdue && (
                      <div className="mb-4 p-2.5 bg-rose-600 text-white text-xs font-bold rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4" />
                          <span>OVERDUE LEAK — PAST RESOLUTION DEADLINE</span>
                        </div>
                        <span className="font-mono text-[11px] opacity-90">Priority Admin Alert</span>
                      </div>
                    )}

                    {/* Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-black text-slate-900">
                          #{task.ticket_number}
                        </span>
                        <span className={`text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-lg ${
                          task.severity === 'burst'
                            ? 'bg-rose-100 text-rose-800'
                            : task.severity === 'steady'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-slate-100 text-slate-800'
                        }`}>
                          {task.severity}
                        </span>
                        {task.is_repeat_leak && (
                          <span className="text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded">
                            Repeat Leak ({task.past_ticket_count}x in 60d)
                          </span>
                        )}
                      </div>

                      <span className={`text-xs font-extrabold uppercase px-3 py-1 rounded-full ${
                        isClosed
                          ? 'bg-emerald-100 text-emerald-800'
                          : isFixed
                          ? 'bg-sky-100 text-sky-800'
                          : isInProgress
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {task.status.replace('_', ' ')}
                      </span>
                    </div>

                    {/* Location */}
                    <div className="mb-4">
                      <h3 className="text-lg font-bold text-slate-900 leading-snug">
                        {task.location_name}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>{task.block} • {task.floor} • {task.location_type}</span>
                      </div>
                    </div>

                    {/* Deadline & Water Loss */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs mb-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">
                          Fix Deadline
                        </span>
                        <span className={`font-bold ${isOverdue ? 'text-rose-600' : 'text-slate-800'}`}>
                          {new Date(task.deadline_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">
                          Water Loss
                        </span>
                        <span className="font-bold text-slate-800">
                          ~{task.water_wasted?.litres || 0} L ({task.water_wasted?.hoursOpen}h)
                        </span>
                      </div>

                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">
                          User Note
                        </span>
                        <span className="text-slate-700 truncate block">
                          {task.user_note || 'No note left'}
                        </span>
                      </div>
                    </div>

                    {/* Photos Preview */}
                    {(task.before_photo_url || task.after_photo_url) && (
                      <div className="flex items-center gap-3 mb-4 text-xs">
                        {task.before_photo_url && (
                          <a
                            href={task.before_photo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 hover:underline font-semibold"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>View User's Before-Photo</span>
                          </a>
                        )}
                        {task.after_photo_url && (
                          <a
                            href={task.after_photo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>After-Photo Uploaded</span>
                          </a>
                        )}
                      </div>
                    )}

                    {/* Plumber Note if added */}
                    {task.plumber_note && (
                      <div className="text-xs text-slate-600 bg-amber-50 p-2.5 rounded-xl border border-amber-200 mb-4">
                        <span className="font-bold text-amber-900">Plumber note: </span>
                        <span>{task.plumber_note}</span>
                      </div>
                    )}

                    {/* Strict 3-step action order */}
                    <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      {isAssigned && (
                        <Button
                          variant="accent"
                          size="md"
                          icon={Play}
                          loading={actionLoadingId === task.id}
                          onClick={() => handleStartWork(task.id)}
                        >
                          1. Start Work
                        </Button>
                      )}

                      {(isInProgress || isAssigned) && (
                        <Button
                          variant={task.after_photo_url ? 'outline' : 'primary'}
                          size="md"
                          icon={Camera}
                          onClick={() => handleOpenPhotoModal(task)}
                        >
                          {task.after_photo_url ? '2. Update After-Photo ✓' : '2. Upload After-Photo'}
                        </Button>
                      )}

                      {(isInProgress || isAssigned) && (
                        <div className="relative group">
                          <Button
                            variant="success"
                            size="md"
                            icon={Check}
                            disabled={!task.after_photo_url}
                            loading={actionLoadingId === task.id}
                            onClick={() => handleMarkFixed(task)}
                          >
                            3. Mark Fixed
                          </Button>
                          {!task.after_photo_url && (
                            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-slate-900 text-white text-[10px] py-1 px-2 rounded-lg whitespace-nowrap shadow-lg z-20">
                              Upload after-photo first
                            </span>
                          )}
                        </div>
                      )}

                      {isFixed && (
                        <div className="text-xs font-bold text-sky-700 bg-sky-50 px-3 py-2 rounded-xl flex items-center gap-2">
                          <Clock className="w-4 h-4 animate-spin text-sky-600" />
                          <span>Marked fixed — Waiting for user verification</span>
                        </div>
                      )}

                      {isClosed && (
                        <div className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-2 rounded-xl flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          <span>Closed & verified by campus user</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MONTHLY CHECK (PHASE 5) */}
      {activeTab === 'monthly' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Monthly Routine Inspections
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Complete the short Yes/No checklist for each assigned location. If a leak is found, a ticket is auto-created.
              </p>
            </div>

            {/* Filter pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {['all', 'pending', 'overdue', 'done'].map(st => (
                <button
                  key={st}
                  onClick={() => setInspectionFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition ${
                    inspectionFilter === st
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredInspections.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No inspections assigned"
              message="No monthly inspection checks found for your assigned locations."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredInspections.map(insp => {
                const isOverdue = insp.status === 'overdue';
                const isDone = insp.status === 'done';

                return (
                  <div
                    key={insp.id}
                    className={`bg-white rounded-3xl p-5 border-2 transition shadow-sm flex flex-col justify-between ${
                      isOverdue
                        ? 'border-rose-400 bg-rose-50/20'
                        : isDone
                        ? 'border-emerald-200 bg-emerald-50/10'
                        : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-bold text-slate-400 uppercase">
                          {insp.block}
                        </span>
                        <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md ${
                          isDone
                            ? 'bg-emerald-100 text-emerald-800'
                            : isOverdue
                            ? 'bg-rose-600 text-white font-black'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {insp.status}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {insp.location_name}
                      </h3>
                      <div className="text-xs text-slate-500 mt-0.5 mb-3">
                        {insp.floor} • {insp.location_type}
                      </div>

                      <div className="text-xs text-slate-500 p-2.5 bg-slate-50 rounded-xl space-y-1 mb-4">
                        <div className="flex justify-between">
                          <span>Inspection Month:</span>
                          <span className="font-bold text-slate-800">{insp.month}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Due By:</span>
                          <span className={`font-semibold ${isOverdue ? 'text-rose-600' : 'text-slate-800'}`}>
                            {new Date(insp.due_date).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        {isDone && insp.completed_at && (
                          <div className="flex justify-between text-emerald-700">
                            <span>Completed:</span>
                            <span className="font-bold">{new Date(insp.completed_at).toLocaleDateString()}</span>
                          </div>
                        )}
                        {insp.created_ticket_number && (
                          <div className="flex justify-between text-rose-700 font-bold pt-1 border-t border-slate-200">
                            <span>Leak Auto-Created:</span>
                            <span className="font-mono">#{insp.created_ticket_number}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      {isDone ? (
                        <div className="text-center p-2.5 bg-emerald-50 text-emerald-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5">
                          <Check className="w-4 h-4" />
                          <span>Inspection Completed</span>
                        </div>
                      ) : (
                        <Button
                          variant={isOverdue ? 'danger' : 'primary'}
                          size="md"
                          fullWidth
                          icon={ClipboardCheck}
                          onClick={() => handleOpenInspection(insp)}
                        >
                          Start Inspection Checklist
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
            <h2 className="text-lg font-bold text-slate-900">Plumber Alerts</h2>
            {unreadNotifCount > 0 && (
              <button
                onClick={handleReadAllNotifications}
                className="text-xs font-bold text-amber-700 hover:text-amber-800"
              >
                Mark all as read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications yet"
              message="You will receive alerts here when new leaks are assigned or users request updates."
            />
          ) : (
            <div className="space-y-3">
              {notifications.map(notif => (
                <div
                  key={notif.id}
                  onClick={() => handleReadNotification(notif.id)}
                  className={`p-4 rounded-2xl border transition cursor-pointer flex items-start gap-3 ${
                    notif.is_read
                      ? 'bg-slate-50 border-slate-200 text-slate-600'
                      : 'bg-amber-50/50 border-amber-300 text-slate-900 font-semibold shadow-sm'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    notif.type === 'overdue_alert' || notif.type === 'inspection_overdue'
                      ? 'bg-rose-100 text-rose-700'
                      : notif.type === 'still_leaking'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-sky-100 text-sky-800'
                  }`}>
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{notif.title}</span>
                      <span className="text-[10px] text-slate-400 font-normal">
                        {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {notif.message}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MONTHLY CHECKLIST MODAL */}
      {activeInspectionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Monthly Routine Inspection
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  {activeInspectionModal.location_name}
                </h3>
              </div>
              <button
                onClick={() => setActiveInspectionModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitInspection} className="p-6 overflow-y-auto space-y-5">
              <div className="text-xs text-slate-500">
                {activeInspectionModal.block} • {activeInspectionModal.floor} • Month: <span className="font-bold">{activeInspectionModal.month}</span>
              </div>

              {/* Yes/No Questions */}
              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                  Short Inspection Checklist
                </span>

                {/* Q1 */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-800 font-semibold">
                    1. Are all taps & valves shutting off completely without dripping?
                  </span>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setChecklist({ ...checklist, taps_shutting: true })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        checklist.taps_shutting ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setChecklist({ ...checklist, taps_shutting: false, leak_detected: true })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        !checklist.taps_shutting ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      No
                    </button>
                  </div>
                </div>

                {/* Q2 */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-800 font-semibold">
                    2. Are pipe joints, fittings & connections dry and rust-free?
                  </span>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setChecklist({ ...checklist, pipes_dry: true })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        checklist.pipes_dry ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setChecklist({ ...checklist, pipes_dry: false, leak_detected: true })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        !checklist.pipes_dry ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      No
                    </button>
                  </div>
                </div>

                {/* Q3 */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-800 font-semibold">
                    3. Is the drainage flowing freely without overflow?
                  </span>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setChecklist({ ...checklist, drain_flowing: true })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        checklist.drain_flowing ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setChecklist({ ...checklist, drain_flowing: false })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        !checklist.drain_flowing ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      No
                    </button>
                  </div>
                </div>

                {/* Q4 */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-800 font-semibold">
                    4. Is the water supply pressure normal?
                  </span>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setChecklist({ ...checklist, pressure_normal: true })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        checklist.pressure_normal ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setChecklist({ ...checklist, pressure_normal: false })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        !checklist.pressure_normal ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      No
                    </button>
                  </div>
                </div>

                {/* Q5: Leak Detected Toggle */}
                <div className={`p-4 rounded-2xl border-2 transition ${
                  checklist.leak_detected ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-black text-slate-900 block">
                        5. Did you detect any leak, seepage, or damage?
                      </span>
                      <span className="text-[11px] text-slate-500">
                        If Yes, a leak ticket will be auto-created for this spot.
                      </span>
                    </div>
                    <div className="flex gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setChecklist({ ...checklist, leak_detected: true })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                          checklist.leak_detected ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setChecklist({ ...checklist, leak_detected: false })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                          !checklist.leak_detected ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        No
                      </button>
                    </div>
                  </div>

                  {/* If leak detected, choose severity */}
                  {checklist.leak_detected && (
                    <div className="mt-3 pt-3 border-t border-rose-200">
                      <span className="text-[11px] font-bold text-rose-800 uppercase block mb-1.5">
                        Select Leak Severity to Auto-Create Ticket:
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {['drip', 'steady', 'burst'].map(sev => (
                          <button
                            key={sev}
                            type="button"
                            onClick={() => setInspectionSeverity(sev)}
                            className={`py-2 px-2 rounded-xl text-xs font-extrabold capitalize transition ${
                              inspectionSeverity === sev
                                ? 'bg-rose-600 text-white shadow-sm'
                                : 'bg-white text-slate-700 border border-slate-300'
                            }`}
                          >
                            {sev === 'drip' ? '💧 Drip (72h)' : sev === 'steady' ? '🌊 Steady (24h)' : '🚨 Burst (2h)'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Photo */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Optional Photo Proof
                </label>
                {inspectionPhotoPreview ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 p-2 bg-slate-50 flex items-center justify-between">
                    <img
                      src={inspectionPhotoPreview}
                      alt="Inspection preview"
                      className="w-16 h-16 object-cover rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setInspectionPhotoFile(null);
                        setInspectionPhotoPreview(null);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-slate-300 hover:border-amber-400 bg-slate-50 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer transition">
                    <Camera className="w-5 h-5 text-amber-600 mb-1" />
                    <span className="text-xs font-bold text-slate-700">Attach Inspection Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleInspectionPhotoChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Inspection Notes
                </label>
                <textarea
                  rows="2"
                  value={inspectionNotes}
                  onChange={(e) => setInspectionNotes(e.target.value)}
                  placeholder="e.g., Checked all 4 taps and main valve. In good condition."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none"
                ></textarea>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setActiveInspectionModal(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  loading={submittingInspection}
                >
                  Submit Inspection
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPLOAD AFTER-PHOTO MODAL */}
      {uploadModalTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Step 2 of 3
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  Upload After-Repair Photo Proof
                </h3>
              </div>
              <button
                onClick={() => setUploadModalTask(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitAfterPhoto} className="p-6 space-y-4">
              <div className="text-xs text-slate-500">
                Ticket <span className="font-mono font-bold text-slate-800">#{uploadModalTask.ticket_number}</span> • {uploadModalTask.location_name}
              </div>

              {actionError && (
                <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-200">
                  {actionError}
                </div>
              )}

              {/* Photo Input / Preview */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-2">
                  Photo Proof (Mandatory to mark fixed) <span className="text-rose-500">*</span>
                </label>
                {photoPreview ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 p-2">
                    <img
                      src={photoPreview}
                      alt="Repair proof"
                      className="w-full h-48 object-cover rounded-xl"
                    />
                    <label className="mt-2 block text-center text-xs font-bold text-sky-700 cursor-pointer hover:underline">
                      Change Photo
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handlePhotoFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-amber-300 hover:border-amber-500 bg-amber-50/40 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition">
                    <Camera className="w-8 h-8 text-amber-600 mb-1" />
                    <span className="text-sm font-bold text-slate-800">
                      Take or Select Repair Photo
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5">
                      Clear shot showing the fixed pipe / tap
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoFileChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Plumber Note */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Repair Details / Note <span className="text-slate-400 font-normal lowercase">(optional)</span>
                </label>
                <textarea
                  rows="2"
                  value={plumberNote}
                  onChange={(e) => setPlumberNote(e.target.value)}
                  placeholder="e.g., Replaced washer and tightened supply line valve."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                ></textarea>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setUploadModalTask(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  loading={uploading}
                >
                  Save Photo Proof
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
