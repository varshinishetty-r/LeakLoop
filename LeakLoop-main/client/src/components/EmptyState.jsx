import React from 'react';
import { Sparkles } from 'lucide-react';
import Button from './Button';

export default function EmptyState({
  icon: Icon = Sparkles,
  title = 'Nothing here yet',
  message = 'There is currently no data to display.',
  actionLabel,
  onAction,
  className = ''
}) {
  return (
    <div className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-sm ${className}`}>
      <div className="w-16 h-16 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 stroke-[1.75]" />
      </div>
      <h3 className="text-xl font-bold text-slate-900 mb-2">{title}</h3>
      <p className="text-slate-600 max-w-sm mb-6 text-sm sm:text-base leading-relaxed">
        {message}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

