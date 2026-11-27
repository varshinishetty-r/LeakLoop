import React, { useState, useEffect } from 'react';
import { 
  MapPin, 
  QrCode, 
  Printer, 
  Plus, 
  Edit2, 
  Wrench, 
  Search, 
  Filter, 
  Droplet, 
  ExternalLink,
  CheckCircle,
  Building2
} from 'lucide-react';
import { getLocations, getPlumbers, createLocation, updateLocation, getLocation } from '../api';
import { useAuth } from '../context/AuthContext';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import QRCodeModal from '../components/QRCodeModal';

export default function LocationsPage({ onOpenReport }) {
  const { isAdmin } = useAuth();
  const [locations, setLocations] = useState([]);
  const [plumbers, setPlumbers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBlock, setSelectedBlock] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeQRLocation, setActiveQRLocation] = useState(null);
  const [isPrintMode, setIsPrintMode] = useState(false);

  // Form modal state (Add / Edit)
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    block: 'Engineering Block',
    floor: 'Ground Floor',
    type: 'Washroom',
    assigned_plumber_id: ''
  });
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [locs, plumbs] = await Promise.all([
        getLocations(),
        getPlumbers().catch(() => [])
      ]);
      setLocations(locs);
      setPlumbers(plumbs);
    } catch (err) {
      console.error('Failed to load locations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const blocks = ['All', ...new Set(locations.map(l => l.block))];

  const filteredLocations = locations.filter(loc => {
    const matchesBlock = selectedBlock === 'All' || loc.block === selectedBlock;
    const matchesSearch = loc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          loc.block.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          loc.type.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesBlock && matchesSearch;
  });

  const handleOpenQR = async (loc) => {
    try {
      const detailed = await getLocation(loc.id);
      setActiveQRLocation(detailed);
    } catch (err) {
      alert('Failed to load QR code.');
    }
  };

  const handleOpenAddModal = () => {
    setEditingLocation(null);
    setFormData({
      name: '',
      block: 'Engineering Block',
      floor: 'Ground Floor',
      type: 'Washroom',
      assigned_plumber_id: plumbers[0]?.id || ''
    });
    setFormError('');
    setShowFormModal(true);
  };

  const handleOpenEditModal = (loc) => {
    setEditingLocation(loc);
    setFormData({
      name: loc.name,
      block: loc.block,
      floor: loc.floor,
      type: loc.type,
      assigned_plumber_id: loc.assigned_plumber_id || ''
    });
    setFormError('');
    setShowFormModal(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setFormError('Please enter a location name.');
      return;
    }

    setFormSubmitting(true);
    setFormError('');

    try {
      if (editingLocation) {
        await updateLocation(editingLocation.id, {
          ...formData,
          assigned_plumber_id: formData.assigned_plumber_id ? parseInt(formData.assigned_plumber_id, 10) : null
        });
      } else {
        await createLocation({
          ...formData,
          assigned_plumber_id: formData.assigned_plumber_id ? parseInt(formData.assigned_plumber_id, 10) : null
        });
      }
      setShowFormModal(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save location.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handlePrintAll = () => {
    window.print();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 text-sky-600 font-semibold text-xs tracking-wider uppercase mb-1">
            <Building2 className="w-4 h-4" />
            <span>Campus Infrastructure</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Locations & QR Codes
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {locations.length} campus water points registered across {blocks.length - 1} blocks.
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="md"
            icon={Printer}
            onClick={() => setIsPrintMode(!isPrintMode)}
          >
            {isPrintMode ? 'Exit Print View' : 'Print All QR Cards'}
          </Button>

          {isAdmin && (
            <Button
              variant="primary"
              size="md"
              icon={Plus}
              onClick={handleOpenAddModal}
            >
              Add Location
            </Button>
          )}
        </div>
      </div>

      {/* Printable Sheet View */}
      {isPrintMode ? (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm mb-12">
          <div className="flex items-center justify-between pb-6 border-b border-slate-200 mb-6 print:hidden">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Printable QR Stickers Sheet</h2>
              <p className="text-sm text-slate-500">
                Ready for standard letter/A4 printing. Cut along dashed lines and stick beside taps.
              </p>
            </div>
            <Button variant="primary" size="md" icon={Printer} onClick={handlePrintAll}>
              Print Sheet Now
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {filteredLocations.map(loc => (
              <div
                key={loc.id}
                className="border-2 border-dashed border-slate-300 rounded-2xl p-4 flex flex-col items-center text-center bg-slate-50 break-inside-avoid shadow-sm"
              >
                <div className="text-[10px] font-black uppercase text-sky-700 tracking-wider">
                  Campus Water Point • {loc.block}
                </div>
                <div className="font-extrabold text-slate-900 text-sm mt-1 mb-0.5 line-clamp-1">
                  {loc.name}
                </div>
                <div className="text-[11px] text-slate-500 mb-2">
                  {loc.floor} • {loc.type}
                </div>

                <div className="p-2 bg-white rounded-xl border border-slate-200 shadow-inner mb-2">
                  {/* Inline QR representation */}
                  <img
                    src={`/api/locations/${loc.id}/qr.png`}
                    alt={`QR Code for ${loc.name}`}
                    className="w-36 h-36 object-contain"
                    loading="lazy"
                  />
                </div>

                <div className="text-[11px] font-bold text-slate-800">
                  Scan to Report a Leak
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Assigned Plumber: {loc.plumber_name || 'Campus Maintenance'}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Filters and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by location name, block, or type..."
            className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm shadow-sm"
          />
        </div>

        {/* Block Filter pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {blocks.map(block => (
            <button
              key={block}
              onClick={() => setSelectedBlock(block)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                selectedBlock === block
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              {block}
            </button>
          ))}
        </div>
      </div>

      {/* Locations List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <div key={n} className="bg-white p-5 rounded-2xl border border-slate-200 animate-pulse h-48"></div>
          ))}
        </div>
      ) : filteredLocations.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No locations found"
          message="No campus locations match your search or filter. Try a different query."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredLocations.map(loc => (
            <div
              key={loc.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between group"
            >
              <div>
                {/* Block & Type Badges */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 bg-sky-50 px-2.5 py-1 rounded-lg">
                    {loc.block}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    {loc.type}
                  </span>
                </div>

                {/* Location Name & Floor */}
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-sky-600 transition leading-snug">
                  {loc.name}
                </h3>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{loc.floor}</span>
                </div>

                {/* Plumber Info */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-[10px]">
                      <Wrench className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Plumber</div>
                      <div className="font-semibold text-slate-800">
                        {loc.plumber_name || 'Unassigned'}
                      </div>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => handleOpenEditModal(loc)}
                      className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition"
                      title="Edit location or plumber"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={QrCode}
                  onClick={() => handleOpenQR(loc)}
                >
                  View QR
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={ExternalLink}
                  onClick={() => onOpenReport(loc.id)}
                >
                  Report
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* QR Code Modal */}
      {activeQRLocation && (
        <QRCodeModal
          location={activeQRLocation}
          onClose={() => setActiveQRLocation(null)}
          onOpenReport={(locId) => {
            setActiveQRLocation(null);
            onOpenReport(locId);
          }}
        />
      )}

      {/* Add / Edit Location Modal (Admin) */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {editingLocation ? 'Edit Campus Location' : 'Add New Campus Location'}
              </h3>
              <button
                onClick={() => setShowFormModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-200">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Location Name
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., 2nd Floor Chemistry Lab Washbasin"
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Campus Block
                  </label>
                  <select
                    value={formData.block}
                    onChange={(e) => setFormData({ ...formData, block: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="Engineering Block">Engineering Block</option>
                    <option value="Science Block">Science Block</option>
                    <option value="Hostel Block A">Hostel Block A</option>
                    <option value="Admin & Utility Block">Admin & Utility Block</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Floor Level
                  </label>
                  <select
                    value={formData.floor}
                    onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="Basement">Basement</option>
                    <option value="Ground Floor">Ground Floor</option>
                    <option value="1st Floor">1st Floor</option>
                    <option value="2nd Floor">2nd Floor</option>
                    <option value="3rd Floor">3rd Floor</option>
                    <option value="Rooftop">Rooftop</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Water Point Type
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="Washroom">Washroom</option>
                  <option value="Drinking Tap">Drinking Tap</option>
                  <option value="Pump Room">Pump Room</option>
                  <option value="Overhead Tank">Overhead Tank</option>
                  <option value="Garden Valve">Garden Valve</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Assigned Plumber
                </label>
                <select
                  value={formData.assigned_plumber_id}
                  onChange={(e) => setFormData({ ...formData, assigned_plumber_id: e.target.value })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">-- Unassigned --</option>
                  {plumbers.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setShowFormModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  loading={formSubmitting}
                >
                  {editingLocation ? 'Save Changes' : 'Create Location'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

