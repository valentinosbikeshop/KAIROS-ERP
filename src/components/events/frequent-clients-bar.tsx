'use client';

import { useEffect, useMemo, useState } from 'react';
import { Building2, TrendingUp, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { computeProjectFinancials } from '@/lib/finance-core';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { cn, formatCLP } from '@/lib/utils';
import type { Event, EventItem } from '@/types';

export interface ClientCommercialProfile {
  clientName: string;
  projectsCount: number;
  closedCount: number;
  totalNetRevenueClp: number;
  avgMarginPct: number;
  lastLocation: string | null;
}

interface FrequentClientsBarProps {
  selectedClient: string;
  onSelectClient: (profile: ClientCommercialProfile) => void;
  disabled?: boolean;
}

export function FrequentClientsBar({
  selectedClient,
  onSelectClient,
  disabled = false,
}: FrequentClientsBarProps) {
  const { organization, industry } = useWorkspaceConfig();
  const [rows, setRows] = useState<Array<Event & { event_items?: EventItem[] }>>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('events')
          .select('id, name, client_company, location, status, quote_status, tax_regime, deleted_at, created_at, event_items(*)')
          .is('deleted_at', null)
          .order('created_at', { ascending: false });
        if (!active || !data) return;
        setRows(data as Array<Event & { event_items?: EventItem[] }>);
      } catch {
        // Silent fallback
      }
    };
    void load();
    window.addEventListener('figura:local-db-changed', load);
    window.addEventListener('figura:org-updated', load);
    return () => {
      active = false;
      window.removeEventListener('figura:local-db-changed', load);
      window.removeEventListener('figura:org-updated', load);
    };
  }, [industry.id]);

  const profiles = useMemo<ClientCommercialProfile[]>(() => {
    const map = new Map<
      string,
      {
        displayName: string;
        projectsCount: number;
        closedCount: number;
        netRevenueSum: number;
        utilidadSum: number;
        lastLocation: string | null;
      }
    >();

    const orgTax = organization?.tax_regime || 'afecto_iva';

    rows.forEach((ev) => {
      const rawName = (ev.client_company || '').trim();
      if (!rawName) return;
      const key = rawName.toLowerCase();
      const fin = computeProjectFinancials(ev.event_items || [], {
        taxRegime: ev.tax_regime || orgTax,
        onlyApproved: true,
      });

      const entry = map.get(key) || {
        displayName: rawName,
        projectsCount: 0,
        closedCount: 0,
        netRevenueSum: 0,
        utilidadSum: 0,
        lastLocation: null,
      };

      entry.projectsCount += 1;
      if (
        ev.status === 'approved' ||
        ev.status === 'completed' ||
        ev.quote_status === 'accepted'
      ) {
        entry.closedCount += 1;
      }
      entry.netRevenueSum += fin.facturacionNeta;
      entry.utilidadSum += fin.utilidadNeta;
      if (!entry.lastLocation && ev.location?.trim()) {
        entry.lastLocation = ev.location.trim();
      }
      map.set(key, entry);
    });

    return Array.from(map.values())
      .map((entry) => ({
        clientName: entry.displayName,
        projectsCount: entry.projectsCount,
        closedCount: entry.closedCount,
        totalNetRevenueClp: entry.netRevenueSum,
        avgMarginPct:
          entry.netRevenueSum > 0
            ? (entry.utilidadSum / entry.netRevenueSum) * 100
            : 0,
        lastLocation: entry.lastLocation,
      }))
      .sort((a, b) => b.projectsCount - a.projectsCount || b.totalNetRevenueClp - a.totalNetRevenueClp)
      .slice(0, 5);
  }, [rows, organization?.tax_regime]);

  const activeProfile = useMemo(() => {
    const normalized = selectedClient.trim().toLowerCase();
    if (!normalized) return null;
    return profiles.find((p) => p.clientName.toLowerCase() === normalized) || null;
  }, [profiles, selectedClient]);

  if (profiles.length === 0) return null;

  return (
    <div className="space-y-2 pt-1" data-testid="frequent-clients-bar">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-muted-foreground inline-flex items-center gap-1 mr-1">
          <Building2 className="h-3 w-3" />
          Memoria comercial:
        </span>
        {profiles.map((client) => {
          const isSelected =
            selectedClient.trim().toLowerCase() === client.clientName.toLowerCase();
          return (
            <button
              key={client.clientName}
              type="button"
              disabled={disabled}
              data-testid="frequent-client-chip"
              onClick={() => onSelectClient(client)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
                isSelected
                  ? 'border-[#0F172A] bg-[#0F172A] text-[#EDE0C8]'
                  : 'border-slate-200 bg-slate-50/90 text-slate-700 hover:border-[#8C6F42]/50 hover:bg-white'
              )}
            >
              <span className="truncate max-w-[165px]">{client.clientName}</span>
              <span
                className={cn(
                  'text-[10px] tabular-nums',
                  isSelected ? 'text-[#D8C39E]' : 'text-slate-500'
                )}
              >
                ({client.projectsCount})
              </span>
            </button>
          );
        })}
      </div>

      {activeProfile && (
        <div
          data-testid="frequent-client-insight"
          className="rounded-xl border border-emerald-200/90 bg-emerald-50/60 px-3 py-2 text-[11px] text-emerald-950 flex flex-wrap items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>
              Historial con <strong>{activeProfile.clientName}</strong>: {activeProfile.projectsCount}{' '}
              {activeProfile.projectsCount === 1 ? 'proyecto' : 'proyectos'} ({activeProfile.closedCount}{' '}
              aprob./cerrados)
            </span>
          </span>
          {activeProfile.totalNetRevenueClp > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-emerald-900">
              <TrendingUp className="h-3 w-3" />
              Venta neta acum. {formatCLP(activeProfile.totalNetRevenueClp)} · Margen prom.{' '}
              {activeProfile.avgMarginPct.toFixed(1).replace('.', ',')}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}
