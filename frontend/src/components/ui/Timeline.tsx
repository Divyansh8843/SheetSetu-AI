import { Check, Clock, PackageCheck, Sparkles, Truck, UserCheck, X } from 'lucide-react';
import type { Language, RequestStatus, TimelineEvent } from '../../lib/types';
import { STATUS_LABELS } from '../../lib/i18n';

const ORDERED_STEPS: Array<Exclude<RequestStatus, 'CANCELLED'>> = [
  'SUBMITTED',
  'MATCHED',
  'APPROVED',
  'ASSIGNED',
  'IN_TRANSIT',
  'COMPLETED',
];

const STEP_DESCRIPTIONS: Record<Language, Record<Exclude<RequestStatus, 'CANCELLED'>, string>> = {
  en: {
    SUBMITTED: 'Need captured and queued for matching',
    MATCHED: 'Closest NGO with stock suggested by AI',
    APPROVED: 'Human NGO coordinator verified & reserved stock',
    ASSIGNED: 'Volunteer claimed pickup & delivery',
    IN_TRANSIT: 'Items picked up and moving to drop-off',
    COMPLETED: 'Warm clothing delivered and confirmed',
  },
  hi: {
    SUBMITTED: 'अनुरोध दर्ज किया गया',
    MATCHED: 'AI द्वारा नजदीकी एनजीओ का सुझाव',
    APPROVED: 'एनजीओ समन्वयक द्वारा स्टॉक आरक्षित',
    ASSIGNED: 'स्वयंसेवक को डिलीवरी सौंपी गई',
    IN_TRANSIT: 'राहत सामग्री रास्ते में है',
    COMPLETED: 'सामग्री सुरक्षित पहुँच गई',
  },
};

const STEP_ICON = {
  SUBMITTED: Clock,
  MATCHED: Sparkles,
  APPROVED: PackageCheck,
  ASSIGNED: UserCheck,
  IN_TRANSIT: Truck,
  COMPLETED: Check,
};

export function Timeline({
  currentStatus,
  events,
  language = 'en',
}: {
  currentStatus: RequestStatus;
  events: TimelineEvent[];
  language?: Language;
}) {
  const isCancelled = currentStatus === 'CANCELLED';
  const currentIdx = isCancelled ? -1 : ORDERED_STEPS.indexOf(currentStatus);

  const findEventForStep = (step: RequestStatus) => {
    const matches = events.filter((e) => e.status === step);
    return matches[matches.length - 1];
  };

  return (
    <div className="space-y-0">
      {ORDERED_STEPS.map((step, idx) => {
        const event = findEventForStep(step);
        const isCompleted =
          currentStatus === 'COMPLETED'
            ? true
            : !isCancelled && idx < currentIdx;
        const isCurrent = !isCancelled && currentStatus !== 'COMPLETED' && idx === currentIdx;
        const isLast = idx === ORDERED_STEPS.length - 1 && !isCancelled;

        const Icon = STEP_ICON[step];

        return (
          <div key={step} className="relative flex gap-4 pb-6 last:pb-0">
            {!isLast && (
              <div
                aria-hidden="true"
                className={`absolute left-[17px] top-9 bottom-0 w-0.5 ${
                  isCompleted ? 'bg-emerald-500' : 'bg-slate-200'
                }`}
              />
            )}

            <div className="relative z-10 shrink-0">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isCompleted
                    ? 'bg-emerald-600 text-white'
                    : isCurrent
                    ? 'bg-[#2563EB] text-white timeline-active-pulse'
                    : 'bg-slate-100 text-slate-400 border border-slate-200'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`text-sm font-semibold ${
                    isCurrent
                      ? 'text-[#2563EB]'
                      : isCompleted
                      ? 'text-[#0B1F3A]'
                      : 'text-slate-400'
                  }`}
                >
                  {STATUS_LABELS[language][step]}
                  {isCurrent && (
                    <span className="ml-2 text-xs font-medium text-[#2563EB]">
                      · {language === 'hi' ? 'वर्तमान चरण' : 'Current step'}
                    </span>
                  )}
                </p>
                {event?.timestamp && (
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {event.timestamp}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                {event?.note ??
                  STEP_DESCRIPTIONS[language][step as Exclude<RequestStatus, 'CANCELLED'>]}
              </p>
            </div>
          </div>
        );
      })}

      {isCancelled && (
        <div className="relative flex gap-4 pt-1">
          <div className="relative z-10 shrink-0">
            <div className="w-9 h-9 rounded-full flex items-center justify-center bg-red-600 text-white">
              <X className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-red-700">
                {STATUS_LABELS[language].CANCELLED}
              </p>
              {findEventForStep('CANCELLED')?.timestamp && (
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {findEventForStep('CANCELLED')?.timestamp}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-red-700/90">
              {findEventForStep('CANCELLED')?.note ??
                'Request cancelled and reserved inventory released.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
