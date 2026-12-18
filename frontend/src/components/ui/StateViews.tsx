import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { Card } from './Card';

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <Card padding="md" className="animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="h-4 w-32 bg-slate-200 rounded-md" />
        <div className="h-6 w-20 bg-slate-200 rounded-full" />
      </div>
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-3.5 bg-slate-100 rounded-md"
            style={{ width: `${88 - i * 14}%` }}
          />
        ))}
      </div>
    </Card>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SkeletonCard rows={2} />
        <SkeletonCard rows={2} />
        <SkeletonCard rows={2} />
      </div>
      <SkeletonCard rows={4} />
      <SkeletonCard rows={4} />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <Card padding="lg" className="text-center max-w-lg mx-auto">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F2F7FC] border border-blue-100 flex items-center justify-center text-[#2563EB]">
        {icon ?? (
          <svg
            viewBox="0 0 48 48"
            className="w-8 h-8 text-[#2563EB]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M10 16h28v18a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V16z" />
            <path d="M10 22h28" stroke="#F59E0B" />
            <path d="M16 10h16l4 6H12l4-6z" />
          </svg>
        )}
      </div>
      <h3 className="mt-4 text-lg font-bold text-[#0B1F3A]">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </Card>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <Card padding="lg" className="text-center max-w-lg mx-auto border-red-200">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
        <AlertCircle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-lg font-bold text-[#0B1F3A]">Something went wrong</h3>
      <p className="mt-1.5 text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-center">
        <Button variant="primary" onClick={onRetry}>
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Retry
        </Button>
      </div>
    </Card>
  );
}
