'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useUser } from '@/hooks/use-user';
import { DEFAULT_ADDONS, DEFAULT_PLANS, resolveOrgEntitlements } from '@/lib/entitlements';
import { can } from '@/lib/rbac';
import {
  getDefaultVerticalWorkspaceState,
  getDemoVerticalStorageKey,
  getOrgVerticalStorageKey,
  readHydratedVerticalState,
  readVerticalWorkspaceRow,
  type VerticalWorkspaceMap,
  type VerticalWorkspaceTableRow,
} from '@/lib/vertical-modules';
import type { IndustryType, Organization } from '@/types/database';

export type WorkspaceSyncStatus = 'idle' | 'saving' | 'saved' | 'local_only';

const DEMO_LOCAL_ORG_ID = 'd0000000-0000-4000-8000-000000000000';

interface UseVerticalWorkspaceOptions<K extends IndustryType> {
  industryType: K;
  isDemo: boolean;
  organization: Organization | null | undefined;
}

export function useVerticalWorkspace<K extends IndustryType>({
  industryType,
  isDemo,
  organization,
}: UseVerticalWorkspaceOptions<K>) {
  const { profile } = useUser();
  const isReadOnly = Boolean(
    profile &&
      !can(
        profile,
        'create_edit_quotes',
        organization ? resolveOrgEntitlements(organization, DEFAULT_PLANS, DEFAULT_ADDONS) : undefined
      )
  );
  const orgId = organization?.id || null;
  const [state, setState] = useState<VerticalWorkspaceMap[K]>(() =>
    getDefaultVerticalWorkspaceState(industryType)
  );
  const [hydratedKey, setHydratedKey] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<WorkspaceSyncStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const isSelfWritingRef = useRef(false);
  const hasLocalMutationRef = useRef(false);
  const verticalWorkspaceRowRef = useRef<VerticalWorkspaceTableRow | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestStateRef = useRef<VerticalWorkspaceMap[K]>(state);
  latestStateRef.current = state;

  const scopeKey = `${isDemo ? 'demo' : orgId || 'anon'}:${industryType}`;

  const hydrateFromStorageAndOrg = useCallback(
    (orgOverride?: Organization | null, rowOverride?: VerticalWorkspaceTableRow | null) => {
      const targetOrg = orgOverride !== undefined ? orgOverride : organization;
      const targetRow =
        rowOverride !== undefined ? rowOverride : verticalWorkspaceRowRef.current;
      const hydrated = readHydratedVerticalState(industryType, {
        isDemo,
        organization: targetOrg,
        verticalWorkspaceRow: targetRow,
      });
      setState(hydrated);
      setHydratedKey(`${isDemo ? 'demo' : targetOrg?.id || 'anon'}:${industryType}`);
      if ((hydrated as { updatedAt?: string })?.updatedAt) {
        setLastSavedAt((hydrated as { updatedAt?: string }).updatedAt || null);
      }
    },
    [industryType, isDemo, organization]
  );

  // Hydrate immediately when scope (demo/org/industry) changes
  useEffect(() => {
    hasLocalMutationRef.current = false;
    verticalWorkspaceRowRef.current = null;
    hydrateFromStorageAndOrg(organization, null);
  }, [scopeKey, hydrateFromStorageAndOrg, organization]);

  // Hydrate from normalized vertical_workspaces.state_json table when authenticated
  useEffect(() => {
    if (isDemo || !orgId || orgId === DEMO_LOCAL_ORG_ID) return;
    let active = true;
    const supabase = createClient();

    void readVerticalWorkspaceRow(supabase, orgId, industryType).then((row) => {
      if (!active || !row) return;
      verticalWorkspaceRowRef.current = row;
      if (hasLocalMutationRef.current) {
        const currentTs = (latestStateRef.current as { updatedAt?: string })?.updatedAt
          ? Date.parse(String((latestStateRef.current as { updatedAt?: string }).updatedAt))
          : 0;
        const rowTs = row.updated_at ? Date.parse(row.updated_at) : 0;
        if (currentTs >= rowTs) return;
      }
      hydrateFromStorageAndOrg(organization, row);
    });

    return () => {
      active = false;
    };
  }, [isDemo, orgId, industryType, organization, hydrateFromStorageAndOrg]);

  // Also pick up fresher remote bank_info.__vertical_workspace if organization arrives async
  useEffect(() => {
    if (isDemo || !organization?.bank_info?.__vertical_workspace) return;
    const remote = (organization.bank_info.__vertical_workspace as Record<string, any>)?.[
      industryType
    ];
    if (!remote?.updatedAt) return;
    const currentTs = (latestStateRef.current as { updatedAt?: string })?.updatedAt
      ? Date.parse(String((latestStateRef.current as { updatedAt?: string }).updatedAt))
      : 0;
    const remoteTs = Date.parse(String(remote.updatedAt));
    if (remoteTs > currentTs) {
      hydrateFromStorageAndOrg(organization);
    }
  }, [isDemo, organization, industryType, hydrateFromStorageAndOrg]);

  const persistRemote = useCallback(
    async (nextState: VerticalWorkspaceMap[K]) => {
      if (typeof window === 'undefined' || isReadOnly) return;
      const targetOrgId = organization?.id;
      if (!targetOrgId || (isDemo && targetOrgId === DEMO_LOCAL_ORG_ID)) {
        setSyncStatus('local_only');
        return;
      }

      isSelfWritingRef.current = true;
      try {
        const supabase = createClient();
        const updatedIso =
          (nextState as { updatedAt?: string }).updatedAt || new Date().toISOString();

        // 1. Sincronización principal con tabla normalizada vertical_workspaces (columna state_json)
        let vwSaved = false;
        try {
          const { error: vwError } = await (supabase.from('vertical_workspaces') as any).upsert(
            {
              organization_id: targetOrgId,
              industry_type: industryType,
              state_json: nextState,
              updated_at: updatedIso,
            },
            { onConflict: 'organization_id,industry_type' }
          );
          vwSaved = !vwError;
          if (vwSaved) {
            verticalWorkspaceRowRef.current = {
              state_json: nextState,
              updated_at: updatedIso,
            };
          }
        } catch {
          vwSaved = false;
        }

        // 2. Respaldo / compatibilidad en bank_info.__vertical_workspace (si el rol puede actualizar organizations)
        let orgSaved = false;
        try {
          const { data: freshOrg } = await (supabase.from('organizations') as any)
            .select('bank_info')
            .eq('id', targetOrgId)
            .single();

          const baseBank = (
            freshOrg?.bank_info ||
            organization?.bank_info ||
            {}
          ) as Record<string, unknown>;
          const prevWorkspaces = (
            baseBank.__vertical_workspace && typeof baseBank.__vertical_workspace === 'object'
              ? baseBank.__vertical_workspace
              : {}
          ) as Record<string, unknown>;

          const mergedBank = {
            ...baseBank,
            __vertical_workspace: {
              ...prevWorkspaces,
              [industryType]: nextState,
            },
          };

          const { error: orgErr } = await (supabase.from('organizations') as any)
            .update({ bank_info: mergedBank })
            .eq('id', targetOrgId);
          orgSaved = !orgErr;
        } catch {
          orgSaved = false;
        }

        setSyncStatus(vwSaved || orgSaved ? 'saved' : 'local_only');
      } catch {
        setSyncStatus('local_only');
      } finally {
        setTimeout(() => {
          isSelfWritingRef.current = false;
        }, 120);
      }
    },
    [industryType, isDemo, isReadOnly, organization?.id, organization?.bank_info]
  );

  // React immediately to figura:org-updated and figura:local-db-changed
  useEffect(() => {
    const handleExternalSync = () => {
      if (isSelfWritingRef.current) return;
      hydrateFromStorageAndOrg();
    };

    window.addEventListener('figura:org-updated', handleExternalSync);
    window.addEventListener('figura:local-db-changed', handleExternalSync);
    return () => {
      window.removeEventListener('figura:org-updated', handleExternalSync);
      window.removeEventListener('figura:local-db-changed', handleExternalSync);
    };
  }, [hydrateFromStorageAndOrg]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const writeLocalImmediately = useCallback(
    (nextState: VerticalWorkspaceMap[K]) => {
      if (typeof window === 'undefined') return;
      try {
        if (isDemo) {
          localStorage.setItem(
            getDemoVerticalStorageKey(industryType),
            JSON.stringify(nextState)
          );
        } else if (orgId) {
          localStorage.setItem(
            getOrgVerticalStorageKey(orgId, industryType),
            JSON.stringify(nextState)
          );
        }
      } catch {
        // Ignore storage quota errors
      }
    },
    [industryType, isDemo, orgId]
  );

  const updateState = useCallback(
    (
      updater:
        | Partial<VerticalWorkspaceMap[K]>
        | ((prev: VerticalWorkspaceMap[K]) => VerticalWorkspaceMap[K])
    ) => {
      if (isReadOnly) return;
      hasLocalMutationRef.current = true;
      setState((prev) => {
        const computed =
          typeof updater === 'function'
            ? (updater as (p: VerticalWorkspaceMap[K]) => VerticalWorkspaceMap[K])(prev)
            : { ...prev, ...updater };
        const stamped = {
          ...computed,
          updatedAt: new Date().toISOString(),
        } as VerticalWorkspaceMap[K];

        writeLocalImmediately(stamped);
        setLastSavedAt((stamped as { updatedAt?: string }).updatedAt || null);
        setSyncStatus('saving');

        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        debounceTimerRef.current = setTimeout(() => {
          void persistRemote(stamped);
        }, 500);

        return stamped;
      });
    },
    [isReadOnly, persistRemote, writeLocalImmediately]
  );

  const saveNow = useCallback(async () => {
    if (isReadOnly) return;
    hasLocalMutationRef.current = true;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const stamped = {
      ...latestStateRef.current,
      updatedAt: new Date().toISOString(),
    } as VerticalWorkspaceMap[K];
    setState(stamped);
    writeLocalImmediately(stamped);
    setLastSavedAt((stamped as { updatedAt?: string }).updatedAt || null);
    setSyncStatus('saving');
    await persistRemote(stamped);
  }, [isReadOnly, persistRemote, writeLocalImmediately]);

  const resetToDefaults = useCallback(async () => {
    if (isReadOnly) return;
    hasLocalMutationRef.current = true;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const fresh = {
      ...getDefaultVerticalWorkspaceState(industryType),
      updatedAt: new Date().toISOString(),
    } as VerticalWorkspaceMap[K];
    setState(fresh);
    writeLocalImmediately(fresh);
    setLastSavedAt((fresh as { updatedAt?: string }).updatedAt || null);
    setSyncStatus('saving');
    await persistRemote(fresh);
  }, [industryType, isReadOnly, persistRemote, writeLocalImmediately]);

  return {
    state,
    isReady: hydratedKey === scopeKey,
    syncStatus,
    lastSavedAt,
    updateState,
    saveNow,
    resetToDefaults,
  };
}
