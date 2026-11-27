import React from 'react';
import { X, Download, ExternalLink, MapPin, Wrench, Copy, Check } from 'lucide-react';
import Button from './Button';

export default function QRCodeModal({ location, onClose, onOpenReport }) {
  const [copied, setCopied] = React.useState(false);

  if (!location) return null;

  const copyUrl = () => {
    navigator.clipboard.writeText(location.report_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadQR = () => {
    const link = document.createElement('a');
    link.href = location.qr_code;
    link.download = `LeakLoop-QR-${location.block.replace(/\s+/g, '_')}-${location.name.replace(/\s+/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-sky-50 border-b border-sky-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse"></span>
            <span className="text-xs font-bold text-sky-800 uppercase tracking-wider">Campus QR Sticker</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 rounded-full transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Card Area */}
        <div className="p-6 overflow-y-auto flex flex-col items-center text-center">
          <div className="w-full max-w-xs p-6 bg-white border-2 border-dashed border-sky-300 rounded-2xl flex flex-col items-center shadow-inner">
            <div className="text-xs font-bold text-sky-700 mb-1 tracking-wide uppercase">
              {location.block}
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 leading-snug mb-1">
              {location.name}
            </h3>
            <div className="text-xs text-slate-500 mb-4 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-sky-500" />
              <span>{location.floor} • {location.type}</span>
            </div>

            {/* QR Image */}
            <div className="p-3 bg-white border border-slate-200 rounded-2xl shadow-sm mb-3">
              <img
                src={location.qr_code}
                alt={`QR code for ${location.name}`}
                className="w-48 h-48 object-contain"
              />
            </div>

            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              Scan with any phone camera to report water leak at this location.
            </p>
          </div>

          {/* Assigned Plumber Note */}
          <div className="mt-4 w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
            <div className="flex items-center gap-2 text-left">
              <Wrench className="w-4 h-4 text-sky-600 flex-shrink-0" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Assigned Plumber</span>
                <span className="font-semibold text-slate-800">
                  {location.plumber_name || 'Unassigned'}
                </span>
              </div>
            </div>
            {location.plumber_phone && (
              <span className="text-slate-500 font-mono text-[11px]">{location.plumber_phone}</span>
            )}
          </div>

          {/* Direct URL testing box */}
          <div className="mt-3 w-full bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2">
            <span className="truncate text-slate-500 font-mono text-[11px] text-left">
              {location.report_url}
            </span>
            <button
              onClick={copyUrl}
              className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md font-medium text-[11px] inline-flex items-center gap-1 flex-shrink-0 transition"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            size="md"
            icon={Download}
            onClick={downloadQR}
          >
            Download PNG
          </Button>

          <Button
            variant="primary"
            size="md"
            icon={ExternalLink}
            onClick={() => onOpenReport(location.id)}
          >
            Open Report
          </Button>
        </div>
      </div>
    </div>
  );
}

