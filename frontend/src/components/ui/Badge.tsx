import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Truck,
  XCircle,
  Sparkles,
} from 'lucide-react';
import type { Language, RequestStatus, UrgencyLevel } from '../../lib/types';
import { STATUS_LABELS, UI_COPY, URGENCY_LABELS } from '../../lib/i18n';

export type BadgeTone = 'green' | 'amber' | 'red' | 'blue' | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  amber: 'bg-amber-50 text-amber-800 border-amber-200/90',
  red: 'bg-red-50 text-red-800 border-red-200/80',
  blue: 'bg-blue-50 text-blue-800 border-blue-200/80',
  slate: 'bg-slate-100 text-slate-700 border-slate-200/80',
};

export function Badge({
  tone = 'slate',
  icon,
  children,
  className = '',
}: {
  tone?: BadgeTone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${TONE_CLASSES[tone]} ${className}`}
    >
      {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

export function StatusBadge({
  status,
  language = 'en',
}: {
  status: RequestStatus;
  language?: Language;
}) {
  const label = STATUS_LABELS[language][status];

  switch (status) {
    case 'COMPLETED':
      return (
        <Badge tone="green" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
          {label}
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge tone="red" icon={<XCircle className="w-3.5 h-3.5" />}>
          {label}
        </Badge>
      );
    case 'IN_TRANSIT':
      return (
        <Badge tone="blue" icon={<Truck className="w-3.5 h-3.5" />}>
          {label}
        </Badge>
      );
    case 'ASSIGNED':
    case 'APPROVED':
      return (
        <Badge tone="blue" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
          {label}
        </Badge>
      );
    case 'MATCHED':
      return (
        <Badge tone="amber" icon={<Sparkles className="w-3.5 h-3.5" />}>
          {label}
        </Badge>
      );
    case 'SUBMITTED':
    default:
      return (
        <Badge tone="amber" icon={<Clock className="w-3.5 h-3.5" />}>
          {label}
        </Badge>
      );
  }
}

export function UrgencyBadge({
  urgency,
  language = 'en',
}: {
  urgency: UrgencyLevel;
  language?: Language;
}) {
  const label = URGENCY_LABELS[language][urgency];
  const tone: BadgeTone =
    urgency === 'CRITICAL'
      ? 'red'
      : urgency === 'HIGH'
      ? 'amber'
      : urgency === 'MEDIUM'
      ? 'blue'
      : 'slate';

  return (
    <Badge
      tone={tone}
      icon={
        urgency === 'CRITICAL' || urgency === 'HIGH' ? (
          <AlertTriangle className="w-3.5 h-3.5" />
        ) : undefined
      }
    >
      {label}
    </Badge>
  );
}

export function DemoDataBadge({ language = 'en' }: { language?: Language }) {
  return (
    <Badge tone="slate" icon={<Database className="w-3 h-3" />}>
      {UI_COPY[language].demoData}
    </Badge>
  );
}
