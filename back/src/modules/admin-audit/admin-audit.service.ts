import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export const AUDIT_ACTIONS = [
  'club.status',
  'account.active',
  'review.visibility',
  'review.delete',
  'billing.run',
  'admin.create',
  'admin.active',
  'admin.password',
  'license.verify',
  'payments.export',
  'admin.update',
  'rule.create',
  'rule.update',
  'rule.publish',
  'rule.delete',
  'content.text',
  'content.image',
  'content.reset',
  'inbox.status',
  'inbox.reply',
  'catalog.create',
  'catalog.update',
  'catalog.delete',
  'account.view',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditInput {
  idAdmin: number;
  action: AuditAction;
  entityType: string;
  entityId?: number | null;
  detail?: string | null;
}

const PAGE_SIZE = 25;
const MAX_DETAIL = 800;

@Injectable()
export class AdminAuditService {
  private readonly logger = new Logger(AdminAuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditInput): Promise<void> {
    try {
      await this.prisma.admin_Audit_Log.create({
        data: {
          idAdmin: input.idAdmin,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId ?? null,
          detail: input.detail ? input.detail.slice(0, MAX_DETAIL) : null,
        },
      });
    } catch (error) {
      this.logger.error(`No se pudo registrar la acción ${input.action} del admin ${input.idAdmin}`, error as Error);
    }
  }

  async listMine(idAdmin: number) {
    const rows = await this.prisma.admin_Audit_Log.findMany({
      where: { idAdmin },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      detail: row.detail,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async list(actionRaw?: string, pageRaw?: string, adminIdRaw?: string, fromRaw?: string, toRaw?: string) {
    const action = AUDIT_ACTIONS.find((item) => item === actionRaw);
    const parsed = Math.floor(Number(pageRaw));
    const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    const where: { action?: string; idAdmin?: number; createdAt?: { gte?: Date; lte?: Date } } = {};
    if (action) where.action = action;

    const adminId = Math.floor(Number(adminIdRaw));
    if (Number.isFinite(adminId) && adminId > 0) where.idAdmin = adminId;

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const range: { gte?: Date; lte?: Date } = {};
    if (fromRaw && dateRegex.test(fromRaw)) range.gte = new Date(`${fromRaw}T00:00:00`);
    if (toRaw && dateRegex.test(toRaw)) range.lte = new Date(`${toRaw}T23:59:59`);
    if (range.gte || range.lte) where.createdAt = range;

    const [total, rows] = await Promise.all([
      this.prisma.admin_Audit_Log.count({ where }),
      this.prisma.admin_Audit_Log.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);

    const admins = await this.prisma.admins.findMany({
      where: { id: { in: Array.from(new Set(rows.map((row) => row.idAdmin))) } },
      select: { id: true, firstName: true, lastName: true },
    });
    const nameById = new Map(admins.map((admin) => [admin.id, `${admin.firstName} ${admin.lastName}`] as [number, string]));

    return {
      total,
      page,
      pageSize: PAGE_SIZE,
      items: rows.map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        detail: row.detail,
        createdAt: row.createdAt.toISOString(),
        admin: nameById.get(row.idAdmin) ?? `Admin #${row.idAdmin}`,
      })),
    };
  }
}