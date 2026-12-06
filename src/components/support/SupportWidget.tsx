'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  HelpCircle,
  LifeBuoy,
  Loader2,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useUser } from '@/hooks/use-user';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import {
  resolveSupportAccess,
  SUPPORT_MAX_MESSAGE_CHARS,
} from '@/lib/support-access';
import {
  searchSupportFaq,
  SUPPORT_FAQ_CATEGORIES,
  type SupportFaqCategory,
} from '@/lib/support-faq';
import { cn } from '@/lib/utils';

interface PendingActionView {
  token: string;
  kind: string;
  title: string;
  summary: string;
  expiresAt: string;
  status?: 'pending' | 'executing' | 'confirmed' | 'cancelled' | 'error';
  resultMessage?: string;
}

interface TicketView {
  ref: string;
  category: string;
  severity: string;
  deduplicated?: boolean;
}

interface ChatMessageItem {
  id: string;
  role: 'user' | 'model';
  text: string;
  toolsUsed?: string[];
  pendingAction?: PendingActionView;
  ticket?: TicketView;
}

interface SupportQuotaState {
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
}

interface KhipuCheckState {
  loading: boolean;
  outcome?: string;
  message?: string;
  error?: string;
}

const TOOL_LABELS: Record<string, string> = {
  reconcile_khipu_payment: 'Khipu API',
  manage_billing_dte: 'Facturación DTE',
  diagnose_workspace_issue: 'Diagnóstico',
  assist_team_and_auth: 'Equipo & Auth',
  escalate_critical_ticket: 'Ticket Crítico',
};

const QUICK_INTENT_CHIPS = [
  'Verificar mi pago Khipu reciente',
  'Revisar mis facturas y Perfil Tributario DTE',
  '¿Por qué está bloqueado un módulo o cuál es mi cuota?',
  'Revisar estado de equipo, invitaciones y 2FA',
];

function createSessionUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Lightweight, safe React formatter supporting **bold** and bullet lines without markdown libs.
 */
function renderFormattedText(text: string): React.ReactNode {
  const lines = String(text || '').split('\n');
  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={`sp-${lineIdx}`} className="h-1.5" />;
    }
    const isBullet = /^[-•*]\s+/.test(trimmed);
    const content = isBullet ? trimmed.replace(/^[-•*]\s+/, '') : line;
    const segments = content.split(/(\*\*[^*]+\*\*)/g).map((seg, segIdx) => {
      if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
        return (
          <strong key={segIdx} className="font-semibold text-slate-900">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={segIdx}>{seg}</React.Fragment>;
    });

    if (isBullet) {
      return (
        <div key={`li-${lineIdx}`} className="flex items-start gap-2 pl-1">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
          <span className="leading-relaxed">{segments}</span>
        </div>
      );
    }

    return (
      <p key={`p-${lineIdx}`} className="leading-relaxed">
        {segments}
      </p>
    );
  });
}

export interface SupportWidgetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SupportWidget({ open, onOpenChange }: SupportWidgetProps) {
  const pathname = usePathname();
  const { organization, role, isSuperAdmin, isDemo } = useUser();
  const { entitlements } = useWorkspaceConfig();

  const access = useMemo(
    () =>
      resolveSupportAccess(
        entitlements,
        organization
          ? {
              id: organization.id,
              is_demo: isDemo || organization.is_demo,
              is_exempt: organization.is_exempt,
              subscription_status: organization.subscription_status,
              current_period_end: organization.current_period_end,
            }
          : null,
        role,
        isSuperAdmin
      ),
    [entitlements, organization, isDemo, role, isSuperAdmin]
  );

  const [activeTab, setActiveTab] = useState<'ai' | 'faq'>(access.mode === 'ai' ? 'ai' : 'faq');
  const [sessionId] = useState<string>(() => createSessionUuid());
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [quota, setQuota] = useState<SupportQuotaState | null>(null);
  const [staticFallback, setStaticFallback] = useState(false);
  const [outageAction, setOutageAction] = useState<PendingActionView | null>(null);
  const [outageReporting, setOutageReporting] = useState(false);
  const [outageResult, setOutageResult] = useState<string | null>(null);

  // Static FAQ state
  const [faqQuery, setFaqQuery] = useState('');
  const [faqCategory, setFaqCategory] = useState<SupportFaqCategory>('all');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>('khipu-activation');

  // Deterministic Khipu 1-click check state
  const [khipuCheck, setKhipuCheck] = useState<KhipuCheckState>({ loading: false });

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync tab when access mode resolves
  useEffect(() => {
    if (access.mode !== 'ai') {
      setActiveTab('faq');
    }
  }, [access.mode]);

  // Body scroll lock & Escape handler while drawer is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onOpenChange]);

  // Fetch isolated daily support quota ONLY in AI mode ($0 network/API calls in static/free/expired/demo)
  useEffect(() => {
    if (!open || access.mode !== 'ai') return;
    let active = true;
    fetch('/api/support/chat', { method: 'GET', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.mode === 'static') {
          setActiveTab('faq');
          return;
        }
        if (data.quota) {
          setQuota(data.quota);
        }
      })
      .catch(() => {
        // Silent fallback
      });
    return () => {
      active = false;
    };
  }, [open, access.mode]);

  useEffect(() => {
    if (activeTab === 'ai' && open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, activeTab, open]);

  const filteredFaqs = useMemo(
    () => searchSupportFaq(faqQuery, faqCategory),
    [faqQuery, faqCategory]
  );

  const handleDeterministicKhipuCheck = useCallback(async () => {
    if (khipuCheck.loading || !access.canCheckKhipu || access.reason === 'demo') return;
    setKhipuCheck({ loading: true });
    try {
      const res = await fetch('/api/support/khipu-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setKhipuCheck({
          loading: false,
          error: data?.error || 'No se pudo verificar el pago Khipu en este momento.',
        });
        return;
      }

      setKhipuCheck({
        loading: false,
        outcome: data.outcome,
        message: data.message,
      });

      if (data.activated || data.outcome === 'already_paid') {
        window.dispatchEvent(new CustomEvent('figura:org-updated'));
      }
    } catch {
      setKhipuCheck({
        loading: false,
        error: 'Error de conexión al consultar Khipu. Intente nuevamente.',
      });
    }
  }, [khipuCheck.loading, access.canCheckKhipu, access.reason]);

  const handleSendMessage = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? inputText).trim();
      if (!text || sending || access.mode !== 'ai') return;
      if (text.length > SUPPORT_MAX_MESSAGE_CHARS) return;

      setChatError(null);
      setStaticFallback(false);
      setOutageAction(null);
      setOutageResult(null);

      const userMsg: ChatMessageItem = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      if (!overrideText) setInputText('');
      setSending(true);

      try {
        const payloadMessages = nextHistory.slice(-10).map((m) => ({
          role: m.role,
          text: m.text,
        }));

        const res = await fetch('/api/support/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            messages: payloadMessages,
            pathname,
          }),
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 403 && data?.mode === 'static') {
          setChatError(data.error || 'Su plan actual utiliza el Centro de Ayuda Estático.');
          setActiveTab('faq');
          return;
        }

        if (res.status === 429) {
          if (data?.quota) setQuota(data.quota);
          setChatError(
            data?.error || 'Alcanzó el límite temporal de consultas de soporte IA.'
          );
          return;
        }

        if (res.status === 503 || data?.mode === 'static_fallback') {
          setStaticFallback(true);
          if (data?.outageAction) {
            setOutageAction(data.outageAction);
          }
          setChatError(
            data?.error ||
              'El Agente IA de Soporte presenta una indisponibilidad temporal.'
          );
          return;
        }

        if (!res.ok) {
          setChatError(data?.error || 'No se pudo procesar su consulta de soporte.');
          return;
        }

        if (data?.quota) {
          setQuota(data.quota);
        }

        const assistantMsg: ChatMessageItem = {
          id: `a-${Date.now()}`,
          role: 'model',
          text: String(data.reply || ''),
          toolsUsed: Array.isArray(data.toolsUsed) ? data.toolsUsed : [],
          pendingAction: data.pendingAction
            ? { ...data.pendingAction, status: 'pending' }
            : undefined,
          ticket: data.ticket,
        };

        setMessages((prev) => [...prev, assistantMsg]);

        if (
          Array.isArray(data.toolsUsed) &&
          data.toolsUsed.includes('reconcile_khipu_payment')
        ) {
          window.dispatchEvent(new CustomEvent('figura:org-updated'));
        }
      } catch {
        setChatError('Error de red al conectar con Soporte FIGURA.');
      } finally {
        setSending(false);
        window.setTimeout(() => inputRef.current?.focus(), 60);
      }
    },
    [inputText, sending, access.mode, messages, sessionId, pathname]
  );

  const handleConfirmPendingAction = useCallback(
    async (messageId: string, action: PendingActionView) => {
      if (action.status === 'executing' || action.status === 'confirmed') return;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.pendingAction
            ? { ...m, pendingAction: { ...m.pendingAction, status: 'executing' } }
            : m
        )
      );

      try {
        const res = await fetch('/api/support/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: action.token,
            sessionId,
          }),
        });
        const data = await res.json().catch(() => ({}));
        const ok = Boolean(res.ok && data?.ok);
        const resultMessage =
          data?.message ||
          data?.error ||
          (ok ? 'Acción ejecutada correctamente.' : 'No se pudo completar la acción.');

        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId && m.pendingAction
              ? {
                  ...m,
                  pendingAction: {
                    ...m.pendingAction,
                    status: ok ? 'confirmed' : 'error',
                    resultMessage,
                  },
                  ...(data?.ticket ? { ticket: data.ticket } : {}),
                }
              : m
          )
        );

        if (data?.refreshOrg) {
          window.dispatchEvent(new CustomEvent('figura:org-updated'));
        }
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId && m.pendingAction
              ? {
                  ...m,
                  pendingAction: {
                    ...m.pendingAction,
                    status: 'error',
                    resultMessage: 'Error de red ejecutando la confirmación.',
                  },
                }
              : m
          )
        );
      }
    },
    [sessionId]
  );

  const handleCancelPendingAction = useCallback((messageId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.pendingAction
          ? {
              ...m,
              pendingAction: {
                ...m.pendingAction,
                status: 'cancelled',
                resultMessage: 'Acción cancelada por usted. No se realizó ningún cambio.',
              },
            }
          : m
      )
    );
  }, []);

  const handleReportOutage = useCallback(async () => {
    if (!outageAction || outageReporting) return;
    setOutageReporting(true);
    try {
      const res = await fetch('/api/support/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: outageAction.token,
          sessionId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      setOutageResult(
        data?.message || data?.error || 'Incidencia registrada para el equipo técnico.'
      );
      setOutageAction(null);
    } catch {
      setOutageResult('No fue posible enviar el reporte en este momento.');
    } finally {
      setOutageReporting(false);
    }
  }, [outageAction, outageReporting, sessionId]);

  if (!open) return null;

  const isAiAvailable = access.mode === 'ai';
  const showAiTab = isAiAvailable && activeTab === 'ai' && !staticFallback;
  const quotaExhausted = Boolean(quota && quota.remaining <= 0);

  return (
    <div className="fixed inset-0 z-[110] flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] transition-opacity"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />

      {/* Right-side Executive Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="figura-support-title"
        className="relative z-10 flex h-full w-full sm:w-[420px] max-w-full flex-col bg-white text-slate-900 border-l border-slate-200/90 shadow-2xl"
      >
        {/* Dark Obsidian Executive Header */}
        <header className="shrink-0 bg-[#0B0E15] text-[#EEF1F6] px-4 py-3.5 border-b border-[#D8C39E]/20">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D8C39E]/15 border border-[#D8C39E]/35 text-[#D8C39E]">
                {isAiAvailable ? <Bot className="h-4.5 w-4.5" /> : <LifeBuoy className="h-4.5 w-4.5" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2
                    id="figura-support-title"
                    className="text-sm font-semibold tracking-tight text-[#EDE0C8] truncate"
                  >
                    {isAiAvailable ? 'Soporte IA · FIGURA' : 'Centro de Ayuda · FIGURA'}
                  </h2>
                  {isAiAvailable && quota && (
                    <span
                      className="inline-flex items-center rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[#D8C39E] border border-[#D8C39E]/25 shrink-0"
                      title="Cuota diaria dedicada de soporte (no descuenta créditos comerciales)"
                    >
                      {quota.used}/{quota.limit} hoy
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {isAiAvailable
                    ? 'Diagnóstico verificado · Pagos, DTE, F29 y Cuenta'
                    : access.reason === 'demo'
                    ? 'Guía rápida interactiva · Entorno Demo'
                    : 'Respuestas inmediatas y verificación Khipu'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8C39E]"
              aria-label="Cerrar panel de soporte (Esc)"
              title="Cerrar (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mode Tabs (only for paid active plans with AI) */}
          {isAiAvailable && (
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-white/8 p-1">
              <button
                type="button"
                onClick={() => {
                  setStaticFallback(false);
                  setActiveTab('ai');
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-all',
                  activeTab === 'ai' && !staticFallback
                    ? 'bg-[#D8C39E] text-[#0B0E15] shadow-xs'
                    : 'text-slate-300 hover:text-white'
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Agente IA
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('faq')}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-all',
                  activeTab === 'faq' || staticFallback
                    ? 'bg-[#D8C39E] text-[#0B0E15] shadow-xs'
                    : 'text-slate-300 hover:text-white'
                )}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                FAQ &amp; Khipu
              </button>
            </div>
          )}
        </header>

        {/* Scrollable Body */}
        {showAiTab ? (
          <>
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 bg-slate-50/70">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                      <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>Asistente Técnico con Acciones Verificadas</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Puedo conciliar pagos Khipu en vivo, revisar o preparar cambios de su Perfil Tributario DTE, diagnosticar bloqueos/cuotas, revisar su F29 del mes y asistir con accesos del equipo. Sus consultas de soporte <strong>no descuentan</strong> créditos de la Suite IA comercial.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 px-0.5">
                      Consultas rápidas
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {QUICK_INTENT_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={sending || quotaExhausted}
                          onClick={() => void handleSendMessage(chip)}
                          className="text-left rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] transition-all disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col gap-1.5',
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs space-y-1.5',
                      msg.role === 'user'
                        ? 'bg-[#0B0E15] text-[#EEF1F6] rounded-br-sm'
                        : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-sm'
                    )}
                  >
                    {msg.role === 'user' ? (
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    ) : (
                      <div className="space-y-1">{renderFormattedText(msg.text)}</div>
                    )}

                    {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                      <div className="pt-1.5 mt-1 border-t border-slate-100 flex flex-wrap gap-1">
                        {msg.toolsUsed.map((tool) => (
                          <Badge
                            key={tool}
                            variant="secondary"
                            className="text-[10px] py-0 px-1.5 font-medium bg-slate-100 text-slate-600 border-slate-200"
                          >
                            {TOOL_LABELS[tool] || tool}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Human Confirmation Card for Write Actions */}
                  {msg.pendingAction && (
                    <div className="w-[92%] rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2 shadow-2xs">
                      <div className="flex items-start gap-2">
                        <ShieldCheck className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-amber-950">
                            {msg.pendingAction.title}
                          </p>
                          <p className="text-[11px] text-amber-900/90 mt-0.5 leading-relaxed">
                            {msg.pendingAction.summary}
                          </p>
                        </div>
                      </div>

                      {msg.pendingAction.status === 'pending' && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              void handleConfirmPendingAction(msg.id, msg.pendingAction!)
                            }
                            className="h-7 text-[11px] bg-[#0B0E15] text-[#EDE0C8] hover:bg-slate-800"
                          >
                            Confirmar y ejecutar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCancelPendingAction(msg.id)}
                            className="h-7 text-[11px] text-slate-600 hover:text-slate-900"
                          >
                            Cancelar
                          </Button>
                        </div>
                      )}

                      {msg.pendingAction.status === 'executing' && (
                        <div className="flex items-center gap-1.5 text-[11px] text-amber-800">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Ejecutando cambio verificado...</span>
                        </div>
                      )}

                      {msg.pendingAction.status === 'confirmed' && (
                        <div className="flex items-start gap-1.5 text-[11px] text-emerald-800 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>{msg.pendingAction.resultMessage}</span>
                        </div>
                      )}

                      {(msg.pendingAction.status === 'cancelled' ||
                        msg.pendingAction.status === 'error') && (
                        <p className="text-[11px] text-slate-700">
                          {msg.pendingAction.resultMessage}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Escalated Ticket Badge */}
                  {msg.ticket && (
                    <div className="w-[92%] rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-indigo-950 font-medium">
                        <Ticket className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                        <span>Ticket {msg.ticket.ref}</span>
                      </div>
                      <Badge className="bg-indigo-600 text-white text-[10px]">
                        {msg.ticket.deduplicated ? 'Activo' : 'Escalado'}
                      </Badge>
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-500 px-1 py-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-700" />
                  <span>Verificando su cuenta y preparando respuesta...</span>
                </div>
              )}

              {chatError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{chatError}</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Chat Input Footer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="shrink-0 border-t border-slate-200 bg-white p-3 space-y-2"
            >
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value.slice(0, SUPPORT_MAX_MESSAGE_CHARS))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder={
                    quotaExhausted
                      ? 'Cuota diaria de soporte alcanzada hasta las 00:00 CL.'
                      : 'Escriba su consulta sobre pagos, DTE, F29 o cuenta...'
                  }
                  disabled={sending || quotaExhausted}
                  rows={2}
                  aria-label="Consulta para Soporte IA"
                  className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={sending || quotaExhausted || !inputText.trim()}
                  className="h-10 w-10 shrink-0 rounded-xl bg-[#0B0E15] text-[#EDE0C8] hover:bg-slate-800 disabled:opacity-40"
                  aria-label="Enviar consulta"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
                <span>Enter para enviar · Shift+Enter nueva línea</span>
                <span>
                  {inputText.length}/{SUPPORT_MAX_MESSAGE_CHARS}
                </span>
              </div>
            </form>
          </>
        ) : (
          /* Static Help Center / FAQ Mode ($0 AI cost) */
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 bg-slate-50/70">
            {/* Fallback 503 Outage Notice */}
            {staticFallback && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-amber-950">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Agente IA en mantenimiento temporal</p>
                    <p className="text-[11px] text-amber-900/90 mt-0.5">
                      {chatError ||
                        'Mientras se restablece, puede consultar nuestras guías o verificar su pago Khipu directamente.'}
                    </p>
                  </div>
                </div>
                {outageAction && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={outageReporting}
                    onClick={() => void handleReportOutage()}
                    className="h-8 text-xs bg-[#0B0E15] text-[#EDE0C8] hover:bg-slate-800 w-full gap-1.5"
                  >
                    {outageReporting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Ticket className="h-3.5 w-3.5" />
                    )}
                    Reportar falla técnica al equipo
                  </Button>
                )}
                {outageResult && (
                  <p className="text-[11px] font-medium text-emerald-800">{outageResult}</p>
                )}
              </div>
            )}

            {/* Plan-specific Banner for Static Mode */}
            {!isAiAvailable && access.reason === 'expired' && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-amber-950">
                  Suscripción vencida · Sus datos están 100% resguardados
                </p>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  Si ya realizó su transferencia Khipu, presione el botón inferior para activar su plan de inmediato. Si aún no renueva, ingrese a Facturación.
                </p>
                <Link
                  href="/billing"
                  onClick={() => onOpenChange(false)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-950 underline underline-offset-2 hover:text-amber-700"
                >
                  Renovar suscripción en /billing
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {!isAiAvailable && access.reason === 'free' && (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Plan Semilla · Centro de Ayuda Estático
                  </span>
                  <Badge variant="outline" className="text-[10px] border-slate-300 text-slate-700">
                    FAQ
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  El <strong>Agente IA Autónomo de Soporte</strong> (con diagnóstico en vivo de DTE, F29, cuotas y 30 consultas diarias dedicadas) está incluido desde <strong>Operación Esencial</strong>.
                </p>
                <Link
                  href="/billing"
                  onClick={() => onOpenChange(false)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B0E15] hover:underline"
                >
                  Ver planes con Soporte IA
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {!isAiAvailable && access.reason === 'demo' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] text-emerald-950 leading-relaxed">
                Está evaluando el <strong>Entorno Demo</strong>. Explore las preguntas frecuentes operativas sin consumo de API; en cuentas reales con plan pago dispondrá del Agente IA de Soporte en vivo.
              </div>
            )}

            {/* Deterministic 1-Click Khipu Payment Check Card ($0 AI cost; hidden in Demo) */}
            {access.canCheckKhipu && access.reason !== 'demo' && (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-semibold text-slate-900">
                      ¿Pagó por Khipu y su plan aún no aparece activo?
                    </h3>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      Consulte directamente el estado bancario de su última transferencia (últimas 72 horas) sin consumir IA.
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  disabled={khipuCheck.loading}
                  onClick={() => void handleDeterministicKhipuCheck()}
                  className="w-full h-8 text-xs font-medium bg-[#0B0E15] text-[#EDE0C8] hover:bg-slate-800 gap-1.5"
                >
                  {khipuCheck.loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Verificar mi pago Khipu
                </Button>

                {khipuCheck.message && (
                  <div
                    className={cn(
                      'rounded-lg px-2.5 py-2 text-[11px] leading-relaxed',
                      khipuCheck.outcome === 'activated' || khipuCheck.outcome === 'already_paid'
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-slate-50 text-slate-700 border border-slate-200'
                    )}
                  >
                    {khipuCheck.message}
                  </div>
                )}

                {khipuCheck.error && (
                  <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-2">
                    {khipuCheck.error}
                  </p>
                )}
              </div>
            )}

            {/* Searchable Deterministic FAQ */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={faqQuery}
                  onChange={(e) => setFaqQuery(e.target.value)}
                  placeholder="Buscar en Preguntas Frecuentes (Khipu, DTE, F29, 2FA...)"
                  aria-label="Buscar preguntas frecuentes"
                  className="w-full h-9 rounded-xl border border-slate-200 bg-white pl-8.5 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SUPPORT_FAQ_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFaqCategory(cat.id)}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors',
                      faqCategory === cat.id
                        ? 'bg-[#0B0E15] text-[#EDE0C8] border-[#0B0E15]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {filteredFaqs.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    No encontramos preguntas para &ldquo;{faqQuery}&rdquo;. Pruebe con otro término como Khipu, DTE o F29.
                  </p>
                ) : (
                  filteredFaqs.map((item) => {
                    const isExpanded = expandedFaqId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs"
                      >
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedFaqId(isExpanded ? null : item.id)
                          }
                          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-slate-900 hover:bg-slate-50 transition-colors"
                        >
                          <span className="leading-snug">{item.question}</span>
                          <ChevronDown
                            className={cn(
                              'h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200',
                              isExpanded && 'rotate-180 text-slate-700'
                            )}
                          />
                        </button>
                        {isExpanded && (
                          <div className="px-3.5 pb-3 pt-0.5 text-[11.5px] text-slate-600 leading-relaxed space-y-2 border-t border-slate-100">
                            <p className="pt-2">{item.answer}</p>
                            {item.actionLink && (
                              <Link
                                href={item.actionLink.href}
                                onClick={() => onOpenChange(false)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B0E15] hover:underline"
                              >
                                {item.actionLink.label}
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
