import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Edit3,
  MapPin,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useSheetSetu } from '../lib/mockApi';
import { ITEM_LABELS, UI_COPY, URGENCY_LABELS } from '../lib/i18n';
import { detectBestNgoMatch } from '../lib/nlpExtractor';
import { parseMessage } from '../lib/api';
import type { ExtractedDraft, ItemType, UrgencyLevel } from '../lib/types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge, DemoDataBadge, UrgencyBadge } from '../components/ui/Badge';
import { ErrorState, SkeletonCard } from '../components/ui/StateViews';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  timestamp: string;
  createdRequestId?: string;
}

function getQuickChips(draft: ExtractedDraft): string[] {
  if (!draft.item) {
    return ['40 blankets', '25 jackets', '30 sweaters', '20 winter kits'];
  }
  if (!draft.quantity) {
    return ['10', '25', '40', '50'];
  }
  if (!draft.location) {
    return ['Gwalior shelter', 'Lashkar', 'Padav', 'Railway Station'];
  }
  return ['Urgent', 'High', 'Medium', 'Low'];
}

function getMissingFields(draft: ExtractedDraft): Array<keyof ExtractedDraft> {
  const missing: Array<keyof ExtractedDraft> = [];
  if (!draft.item) missing.push('item');
  if (!draft.quantity) missing.push('quantity');
  if (!draft.location) missing.push('location');
  if (!draft.urgency) missing.push('urgency');
  return missing;
}

export function RequestChatPage() {
  const {
    language,
    ngos,
    isLoading,
    error,
    retryLoad,
    submitNewRequest,
    setRole,
  } = useSheetSetu();

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-1',
      sender: 'assistant',
      text:
        language === 'hi'
          ? 'नमस्ते! मैं शीतसेतु सहायक हूँ। आप हिंदी, हिंग्लिश या अंग्रेज़ी में बता सकते हैं कि आपको कितने कंबल या गर्म कपड़े और कहाँ चाहिए।'
          : 'Namaste! Tell me what warm items you need, how many, where, and how urgent it is. You can type in Hindi, Hinglish, or English (e.g., "Hume 40 kambal chahiye Gwalior shelter ke liye").',
      timestamp: 'Now',
    },
  ]);

  const [input, setInput] = useState('');
  const [draft, setDraft] = useState<ExtractedDraft>({});
  const [isTyping, setIsTyping] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const [requesterName, setRequesterName] = useState('Shelter Coordinator');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const confirmLockRef = useRef(false);

  useEffect(() => {
    setRole('requester');
  }, [setRole]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, confirmedId]);

  const isDraftComplete = Boolean(draft.item && draft.quantity && draft.location);
  const effectiveUrgency: UrgencyLevel = draft.urgency ?? 'MEDIUM';
  const quickChips = useMemo(() => getQuickChips(draft), [draft]);

  const matchPreview = useMemo(() => {
    if (!draft.item || !draft.quantity || !draft.location || ngos.length === 0) return null;
    return detectBestNgoMatch(
      {
        item: draft.item,
        quantity: draft.quantity,
        location: draft.location,
        urgency: effectiveUrgency,
      },
      ngos
    );
  }, [draft.item, draft.quantity, draft.location, effectiveUrgency, ngos]);

  const buildMissingPrompt = (next: ExtractedDraft): string => {
    const missing: string[] = [];
    if (!next.item) missing.push('what item (blankets, jackets, sweaters, or winter kits)');
    if (!next.quantity) missing.push('how many units');
    if (!next.location) missing.push('the shelter or drop-off location');

    if (missing.length === 0) {
      return language === 'hi'
        ? 'धन्यवाद! मैंने सारी जानकारी निकाल ली है। कृपया नीचे "अपना अनुरोध पुष्टि करें" कार्ड की जांच करें।'
        : 'Got it! I extracted all details and found a suggested NGO below. Please review and confirm your request.';
    }

    const foundParts: string[] = [];
    if (next.quantity && next.item) {
      foundParts.push(`${next.quantity} ${ITEM_LABELS[language][next.item].toLowerCase()}`);
    } else if (next.item) {
      foundParts.push(ITEM_LABELS[language][next.item].toLowerCase());
    }
    if (next.location) foundParts.push(`for ${next.location}`);
    if (next.urgency) foundParts.push(`(${URGENCY_LABELS[language][next.urgency]})`);

    const prefix = foundParts.length > 0 ? `Noted: ${foundParts.join(' ')}. ` : '';
    return `${prefix}Could you share ${missing.join(' and ')}?`;
  };

  const handleSend = (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || isTyping || confirmedId) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setIsTyping(true);

    void (async () => {
      const missingFields = getMissingFields(draft);
      const parsed = await parseMessage(trimmed, draft, { missingFields });
      const updatedDraft: ExtractedDraft = {
        item: parsed.item ?? draft.item,
        quantity: parsed.quantity ?? draft.quantity,
        location: parsed.location ?? draft.location,
        urgency: parsed.urgency ?? draft.urgency,
      };
      setDraft(updatedDraft);
      const replyText = buildMissingPrompt(updatedDraft);
      setMessages((prev) => [
        ...prev,
        {
          id: `ast-${Date.now()}`,
          sender: 'assistant',
          text: replyText,
          timestamp: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setIsTyping(false);
    })();
  };

  const handleConfirmRequest = async () => {
    if (!isDraftComplete || isConfirming || confirmLockRef.current) return;
    confirmLockRef.current = true;
    setIsConfirming(true);
    try {
      const created = await submitNewRequest({
        requesterName,
        rawInput: messages
          .filter((m) => m.sender === 'user')
          .map((m) => m.text)
          .join(' | '),
        item: draft.item!,
        quantity: draft.quantity!,
        location: draft.location!,
        urgency: effectiveUrgency,
      });
      setConfirmedId(created.id);
      setIsEditing(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `ast-done-${Date.now()}`,
          sender: 'assistant',
          text: `Request ${created.id} is submitted and matched to ${
            ngos.find((n) => n.id === created.suggestedNgoId)?.name ?? 'partner NGO'
          }. A human coordinator will review and approve it shortly.`,
          timestamp: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          createdRequestId: created.id,
        },
      ]);
    } finally {
      confirmLockRef.current = false;
      setIsConfirming(false);
    }
  };

  const handleReset = () => {
    setDraft({});
    setConfirmedId(null);
    setIsEditing(false);
    setInput('');
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'assistant',
        text:
          language === 'hi'
            ? 'नया अनुरोध शुरू करें — बताएं आपको कितने कंबल या गर्म कपड़े और कहाँ चाहिए।'
            : 'Ready for a new request. Type in Hindi, Hinglish, or English (e.g., "Hume 40 kambal chahiye Gwalior shelter ke liye").',
        timestamp: 'Now',
      },
    ]);
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <SkeletonCard rows={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <ErrorState message={error} onRetry={retryLoad} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
            {language === 'hi' ? 'शीत सहायता चैट' : 'Winter Relief Request Chat'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span>{UI_COPY[language].aiRule}</span>
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={handleReset}>
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>{language === 'hi' ? 'नया अनुरोध' : 'New Request'}</span>
        </Button>
      </div>

      {/* Live Extraction Summary Strip */}
      <Card padding="sm" className="mb-4 bg-white">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-slate-500 block">Item</span>
            <span className="font-semibold text-[#0B1F3A]">
              {draft.item ? ITEM_LABELS[language][draft.item] : '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Quantity</span>
            <span className="font-semibold text-[#0B1F3A] tabular-nums">
              {draft.quantity ?? '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Location</span>
            <span className="font-semibold text-[#0B1F3A] truncate block">
              {draft.location ?? '—'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Urgency</span>
            <span className="font-semibold text-[#0B1F3A]">
              {draft.urgency ? URGENCY_LABELS[language][draft.urgency] : '—'}
            </span>
          </div>
        </div>
      </Card>

      {/* Main Chat Window */}
      <Card padding="none" className="overflow-hidden flex flex-col">
        <div className="p-4 sm:p-6 space-y-4 min-h-[340px] max-h-[520px] overflow-y-auto bg-gradient-to-b from-white to-[#F8FBFF]">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div
                    className="w-8 h-8 rounded-full bg-[#0B1F3A] text-white flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[#2563EB] text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-[#0B1F3A] rounded-bl-sm shadow-xs'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.createdRequestId && (
                    <div className="mt-3">
                      <Link to={`/status/${msg.createdRequestId}`}>
                        <Button variant="amber" size="sm">
                          <span>Track {msg.createdRequestId}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Button>
                      </Link>
                    </div>
                  )}
                  <span
                    className={`block mt-1 text-[11px] font-mono ${
                      isUser ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>

                {isUser && (
                  <div
                    className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex items-end gap-2.5" aria-label="Assistant is typing">
              <div className="w-8 h-8 rounded-full bg-[#0B1F3A] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.2s]" />
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.1s]" />
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" />
              </div>
            </div>
          )}

          {/* Confirm Your Request Card */}
          {isDraftComplete && !confirmedId && matchPreview && (
            <div className="pt-2 animate-fade-slide-up">
              <Card padding="md" className="border-blue-200 bg-[#F2F7FC]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-blue-200/60">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <h2 className="text-base font-bold text-[#0B1F3A]">
                      Confirm your request
                    </h2>
                  </div>
                  <UrgencyBadge urgency={effectiveUrgency} language={language} />
                </div>

                {!isEditing ? (
                  <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                      <div>
                        <span className="text-xs text-slate-500 block">Item & Quantity</span>
                        <span className="font-bold text-[#0B1F3A] tabular-nums">
                          {draft.quantity} {ITEM_LABELS[language][draft.item!]}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Drop-off Location</span>
                        <span className="font-semibold text-[#0B1F3A] flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                          {draft.location}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Contact Name</span>
                        <span className="font-semibold text-[#0B1F3A]">{requesterName}</span>
                      </div>
                    </div>

                    {/* AI Suggested NGO + Transparent Reason */}
                    <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#2563EB]">
                          AI Suggested Centre · {UI_COPY[language].aiRule}
                        </span>
                        <DemoDataBadge language={language} />
                      </div>
                      <p className="text-sm font-bold text-[#0B1F3A]">
                        {matchPreview.ngo.name}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-600">
                        {matchPreview.reason}
                      </p>
                      {matchPreview.hasShortage && (
                        <div className="pt-1">
                          <Badge tone="amber" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                            Shortage: only {matchPreview.available} of {draft.quantity} available
                          </Badge>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                      <Button
                        variant="primary"
                        disabled={isConfirming}
                        loading={isConfirming}
                        onClick={handleConfirmRequest}
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Confirm Request</span>
                      </Button>
                      <Button variant="outline" onClick={() => setIsEditing(true)}>
                        <Edit3 className="w-4 h-4" aria-hidden="true" />
                        <span>Edit Details</span>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="edit-item"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Item
                        </label>
                        <select
                          id="edit-item"
                          value={draft.item}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, item: e.target.value as ItemType }))
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm"
                        >
                          <option value="blankets">Blankets</option>
                          <option value="jackets">Jackets</option>
                          <option value="sweaters">Sweaters</option>
                          <option value="winter_kits">Winter Kits</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="edit-qty"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Quantity
                        </label>
                        <input
                          id="edit-qty"
                          type="number"
                          min={1}
                          max={500}
                          value={draft.quantity}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              quantity: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm tabular-nums"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-loc"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Location
                        </label>
                        <input
                          id="edit-loc"
                          type="text"
                          value={draft.location}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, location: e.target.value }))
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-urg"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Urgency
                        </label>
                        <select
                          id="edit-urg"
                          value={effectiveUrgency}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              urgency: e.target.value as UrgencyLevel,
                            }))
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm"
                        >
                          <option value="CRITICAL">Urgent</option>
                          <option value="HIGH">High</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="LOW">Low</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="edit-name"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Requester / Coordinator Name
                      </label>
                      <input
                        id="edit-name"
                        type="text"
                        value={requesterName}
                        onChange={(e) => setRequesterName(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm"
                      />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Button variant="primary" onClick={() => setIsEditing(false)}>
                        Save Changes
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Quick-reply chips + Input bar */}
        <div className="border-t border-slate-200 bg-white p-3 sm:p-4 space-y-3">
          {!confirmedId && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 mr-1">Quick replies:</span>
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSend(chip)}
                  disabled={isTyping}
                  className="min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold bg-[#F2F7FC] text-[#0B1F3A] border border-blue-200/80 hover:bg-blue-50 hover:border-[#2563EB] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2.5"
          >
            <label htmlFor="chat-request-input" className="sr-only">
              Type your relief request in Hindi, Hinglish, or English
            </label>
            <input
              id="chat-request-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={Boolean(confirmedId)}
              placeholder={
                confirmedId
                  ? 'Request confirmed — click New Request to start another'
                  : 'e.g. Hume 40 kambal chahiye Gwalior shelter ke liye'
              }
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-slate-50 border border-slate-300 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB]"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!input.trim() || isTyping || Boolean(confirmedId)}
              aria-label="Send message"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
