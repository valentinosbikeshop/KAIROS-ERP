import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';
import { checkSlidingWindowLimit, extractClientIp } from '@/lib/ai-optimizer';
import { FIGURA_HQ_ORG_SLUG, resolveCanonicalSiteUrl, SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { isDuoProducciones, resolveOrgEntitlements } from '@/lib/entitlements';
import { fetchPlansAndAddonsServer, hydrateOrganizationSaas } from '@/lib/saas-storage';
import { hasGranularRbac } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import {
  escapeHtml,
  sendAutonomousAlertEmail,
  stripHeaderCrlf,
} from '@/lib/autonomous-mailer';
import {
  createSingleUseInvitation,
  listOrganizationInvitations,
  revokeOrganizationInvitation,
} from '@/lib/invitations';
import type { Organization, ProfileRole } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ROLE_ENUM = z.enum([
  'owner',
  'admin',
  'comercial',
  'finanzas',
  'operaciones',
  'contador_lectura',
  'member',
]);

const GRANULAR_ONLY_ROLES = new Set<ProfileRole>([
  'comercial',
  'finanzas',
  'operaciones',
  'contador_lectura',
]);

const CreateInvitationSchema = z.object({
  email: z.string().trim().email('Ingrese un correo electrónico válido.').max(180),
  role: ROLE_ENUM.default('member'),
  ttlHours: z.coerce.number().int().min(1).max(168).optional().default(72),
  organization_id: z.string().uuid().optional(),
  sendEmail: z.boolean().optional().default(true),
});

function getAuthFlags(ctx: Awaited<ReturnType<typeof getAuthenticatedContext>>) {
  if (!ctx || !ctx.profile || ctx.profile.status !== 'active') {
    return {
      allowed: false,
      isSuperAdmin: false,
      isOwner: false,
      orgId: null as string | null,
    };
  }

  const isSuperAdmin =
    Boolean(ctx.profile.is_super_admin) ||
    ctx.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  if (!isSuperAdmin && ctx.organization?.is_demo) {
    return {
      allowed: false,
      isSuperAdmin: false,
      isOwner: false,
      orgId: null as string | null,
    };
  }

  const isCompanyAdmin =
    (ctx.profile.role === 'owner' || ctx.profile.role === 'admin') &&
    Boolean(ctx.profile.organization_id);
  const isOwner = isSuperAdmin || ctx.profile.role === 'owner';

  return {
    allowed: isSuperAdmin || isCompanyAdmin,
    isSuperAdmin,
    isOwner,
    orgId: ctx.profile.organization_id,
  };
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    const flags = getAuthFlags(ctx);
    if (!flags.allowed) {
      return NextResponse.json({ error: 'Acceso restringido.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const requestedOrgId = searchParams.get('organizationId');
    const targetOrgId =
      flags.isSuperAdmin && requestedOrgId && z.string().uuid().safeParse(requestedOrgId).success
        ? requestedOrgId
        : flags.orgId;

    if (!targetOrgId) {
      return NextResponse.json({ invitations: [] });
    }

    const admin = createAdminClient();
    const invitations = await listOrganizationInvitations({
      admin,
      organizationId: targetOrgId,
    });

    return NextResponse.json({ invitations });
  } catch (err: any) {
    console.error('Error GET /api/admin/invitations:', err);
    return NextResponse.json({ error: 'Error al obtener invitaciones.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    const flags = getAuthFlags(ctx);
    if (!flags.allowed || !ctx?.profile) {
      return NextResponse.json({ error: 'Acceso restringido.' }, { status: 403 });
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = CreateInvitationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos de invitación inválidos.' },
        { status: 400 }
      );
    }

    const { email, role, ttlHours, organization_id, sendEmail } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const targetOrgId =
      flags.isSuperAdmin && organization_id ? organization_id : flags.orgId;

    if (!targetOrgId) {
      return NextResponse.json(
        { error: 'Debe especificar una empresa destino.' },
        { status: 400 }
      );
    }

    const allowedRate = checkSlidingWindowLimit(`invite_issue:${targetOrgId}`, 25, 60 * 60_000);
    if (!allowedRate) {
      return NextResponse.json(
        { error: 'Demasiadas invitaciones emitidas en la última hora. Espere unos minutos.' },
        { status: 429 }
      );
    }

    if (role === 'owner' && !flags.isOwner) {
      return NextResponse.json(
        { error: 'Solo el Propietario o Super Administrador puede invitar a otro Propietario.' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    const { data: orgRaw } = await admin
      .from('organizations')
      .select('*')
      .eq('id', targetOrgId)
      .single();

    if (!orgRaw) {
      return NextResponse.json({ error: 'Organización no encontrada.' }, { status: 404 });
    }

    const targetOrg = hydrateOrganizationSaas(orgRaw as Organization)!;
    if (targetOrg.is_demo || targetOrg.slug === FIGURA_HQ_ORG_SLUG || targetOrg.is_active === false) {
      return NextResponse.json(
        { error: 'No se pueden emitir invitaciones externas para esta organización.' },
        { status: 400 }
      );
    }

    const { plans, addons } = await fetchPlansAndAddonsServer();
    const entitlements = resolveOrgEntitlements(targetOrg, plans, addons);

    if (
      !flags.isSuperAdmin &&
      GRANULAR_ONLY_ROLES.has(role) &&
      !hasGranularRbac(entitlements)
    ) {
      return NextResponse.json(
        {
          error:
            'Los roles granulares (Comercial, Finanzas, Operaciones, Contador) están disponibles en Corporativo & Escala ($139.990/mes).',
          upgradeRequired: true,
        },
        { status: 403 }
      );
    }

    if (!isDuoProducciones(targetOrg) && entitlements.maxUsers !== null) {
      const { count: activeCount } = await admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', targetOrgId)
        .eq('status', 'active')
        .eq('is_super_admin', false);

      const nowIso = new Date().toISOString();
      let pendingInviteCount = 0;
      const pendingRes = await (admin as any)
        .from('organization_invitations')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', targetOrgId)
        .in('status', ['pending', 'redeeming'])
        .gt('expires_at', nowIso)
        .neq('invited_email', normalizedEmail);

      if (!pendingRes.error) {
        pendingInviteCount = pendingRes.count || 0;
      } else {
        const existingInvites = await listOrganizationInvitations({
          admin,
          organizationId: targetOrgId,
        }).catch(() => []);
        const nowMs = Date.now();
        pendingInviteCount = existingInvites.filter(
          (inv) =>
            (inv.status === 'pending' || inv.status === 'redeeming') &&
            new Date(inv.expires_at).getTime() > nowMs &&
            inv.invited_email.toLowerCase() !== normalizedEmail
        ).length;
      }

      if ((activeCount || 0) + pendingInviteCount >= entitlements.maxUsers) {
        return NextResponse.json(
          {
            error: `Su plan actual permite hasta ${entitlements.maxUsers} usuario(s) (incluyendo invitaciones pendientes). Revoque una invitación pendiente o amplíe su plan para invitar más integrantes.`,
            upgradeRequired: true,
          },
          { status: 403 }
        );
      }
    }

    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      return NextResponse.json(
        { error: 'Ya existe una cuenta registrada con ese correo electrónico.' },
        { status: 409 }
      );
    }

    const { invitation, rawToken } = await createSingleUseInvitation({
      admin,
      organizationId: targetOrgId,
      invitedEmail: normalizedEmail,
      role,
      ttlHours,
      createdBy: ctx.userId,
      createdByEmail: ctx.email,
    });

    const requestOrigin = req.nextUrl.origin?.replace(/\/$/, '');
    const baseSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()
      ? resolveCanonicalSiteUrl()
      : requestOrigin || resolveCanonicalSiteUrl();
    const inviteUrl = `${baseSiteUrl}/register?invite=${encodeURIComponent(rawToken)}`;

    let emailDeliveryStatus: 'sent' | 'simulated' | 'suppressed' | 'skipped' | 'error' = 'skipped';
    if (sendEmail) {
      const safeOrg = escapeHtml(targetOrg.name);
      const safeUrl = escapeHtml(inviteUrl);
      const safeRole = escapeHtml(role);
      const mailRes = await sendAutonomousAlertEmail({
        to: normalizedEmail,
        subject: `FIGURA · Invitación personal a ${stripHeaderCrlf(targetOrg.name, 80)}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
            <div style="background: #0b0e15; color: #ede0c8; padding: 18px 22px; border-radius: 12px 12px 0 0;">
              <h2 style="margin: 0; font-size: 18px; font-weight: 600;">Invitación Privada a ${safeOrg}</h2>
            </div>
            <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 22px; border-radius: 0 0 12px 12px; background: #ffffff;">
              <p style="font-size: 14px; line-height: 1.6;">
                Ha sido invitado a incorporarse a <strong>${safeOrg}</strong> en FIGURA ERP con rol <strong>${safeRole}</strong>.
              </p>
              <p style="font-size: 13px; color: #475569; line-height: 1.5;">
                Este enlace es estrictamente personal, de <strong>un solo uso</strong>, válido únicamente para <strong>${escapeHtml(normalizedEmail)}</strong> y expira en ${ttlHours} horas.
              </p>
              <p style="margin: 20px 0;">
                <a href="${safeUrl}" style="background: #0b0e15; color: #ede0c8; padding: 11px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 13px;">
                  Activar mi Acceso
                </a>
              </p>
            </div>
          </div>
        `,
        text: `Invitación Privada a ${stripHeaderCrlf(targetOrg.name, 80)}\n\nRol asignado: ${role}\nCorreo autorizado: ${normalizedEmail}\nVálida por ${ttlHours} horas y de un solo uso:\n${inviteUrl}`,
        jobType: 'single_use_invitation',
        summary: `Invitación de uso único emitida para ${normalizedEmail} (${role}).`,
        idempotencyKey: `inv-${invitation.id}`,
        entityRefId: `invitation:${invitation.id}`,
      }).catch(() => ({ status: 'error' as const }));
      emailDeliveryStatus = mailRes.status;
    }

    await logAudit({
      action: 'create',
      entityType: 'profile',
      entityId: invitation.id,
      entityLabel: normalizedEmail,
      before: null,
      after: {
        kind: 'single_use_invitation',
        role,
        token_hint: invitation.token_hint,
        expires_at: invitation.expires_at,
      },
      organizationId: targetOrgId,
      actor: {
        id: ctx.userId,
        email: ctx.email,
        role: ctx.profile.role,
      },
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json(
      {
        invitation,
        inviteToken: rawToken,
        inviteUrl,
        emailDeliveryStatus,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Error POST /api/admin/invitations:', err);
    return NextResponse.json({ error: 'Error al emitir la invitación.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    const flags = getAuthFlags(ctx);
    if (!flags.allowed || !ctx?.profile) {
      return NextResponse.json({ error: 'Acceso restringido.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id || !z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: 'Identificador de invitación inválido.' }, { status: 400 });
    }

    const admin = createAdminClient();

    if (!flags.isOwner) {
      let targetRole: string | null = null;
      const targetRes = await (admin as any)
        .from('organization_invitations')
        .select('id, organization_id, role, status')
        .eq('id', id)
        .maybeSingle();

      if (!targetRes.error) {
        if (
          targetRes.data &&
          targetRes.data.organization_id === flags.orgId &&
          targetRes.data.status === 'pending'
        ) {
          targetRole = targetRes.data.role;
        }
      } else if (flags.orgId) {
        const orgInvites = await listOrganizationInvitations({
          admin,
          organizationId: flags.orgId,
        }).catch(() => []);
        const hit = orgInvites.find((inv) => inv.id === id && inv.status === 'pending');
        targetRole = hit?.role ?? null;
      }

      if (targetRole === 'owner') {
        return NextResponse.json(
          { error: 'Solo el Propietario o Super Administrador puede revocar invitaciones con rol Propietario.' },
          { status: 403 }
        );
      }
    }

    const res = await revokeOrganizationInvitation({
      admin,
      invitationId: id,
      organizationId: flags.orgId || '',
      isSuperAdmin: flags.isSuperAdmin,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error || 'No se pudo revocar la invitación.' }, { status: 404 });
    }

    if (flags.orgId) {
      await logAudit({
        action: 'delete',
        entityType: 'profile',
        entityId: id,
        entityLabel: `Revocación invitación (${id})`,
        organizationId: flags.orgId,
        actor: {
          id: ctx.userId,
          email: ctx.email,
          role: ctx.profile.role,
        },
        ipAddress: extractClientIp(req.headers),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('Error DELETE /api/admin/invitations:', err);
    return NextResponse.json({ error: 'Error al revocar la invitación.' }, { status: 500 });
  }
}
