import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type RequestUser = { id: number; role: string };
type SettingValue = string | number | boolean;
type Section = 'finances' | 'team' | 'notifications';

interface NumberRule {
  min: number;
  max: number;
  integer?: boolean;
}

const MAX_TEXT_LENGTH = 300;

const DEFAULTS: Record<Section, Record<string, SettingValue>> = {
  finances: {
    monthlyRevenueGoal: 0,
    expenseAlertThreshold: 0,
    invoiceNotes: '',
  },
  team: {
    ridersSeeCustomerPhone: true,
    maxDailyDeliveriesPerRider: 20,
    deliveryWindowNotes: '',
  },
  notifications: {
    emailNewSubscription: true,
    emailNewReview: true,
    emailLowStock: true,
    emailDeliveryIncident: true,
  },
};

const NUMBER_RULES: Record<string, NumberRule> = {
  monthlyRevenueGoal: { min: 0, max: 1_000_000_000 },
  expenseAlertThreshold: { min: 0, max: 1_000_000_000 },
  maxDailyDeliveriesPerRider: { min: 1, max: 500, integer: true },
};

const SECTIONS = Object.keys(DEFAULTS) as Section[];

@Injectable()
export class ClubSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertAccess(clubId: number, user: RequestUser) {
    const club = await this.prisma.club.findUnique({ where: { id: clubId }, select: { id: true } });
    if (!club) throw new NotFoundException('Club no encontrado');
    if (user.role === 'admin') return;
    const link = await this.prisma.entrepreneur_Club.findFirst({
      where: { idClub: clubId, idEntrepreneurs: user.id },
    });
    if (!link) throw new ForbiddenException('No tenés acceso a este club');
  }

  private merge(section: Section, stored: unknown): Record<string, SettingValue> {
    const defaults = DEFAULTS[section];
    const source = stored && typeof stored === 'object' && !Array.isArray(stored) ? (stored as Record<string, unknown>) : {};
    const result: Record<string, SettingValue> = {};
    for (const key of Object.keys(defaults)) {
      const value = source[key];
      result[key] = typeof value === typeof defaults[key] ? (value as SettingValue) : defaults[key];
    }
    return result;
  }

  async getAll(clubId: number, user: RequestUser) {
    await this.assertAccess(clubId, user);
    const rows = await this.prisma.club_Setting.findMany({ where: { idClub: clubId } });
    const bySection = new Map(rows.map((row) => [row.section, row.data] as [string, unknown]));
    const result: Record<string, Record<string, SettingValue>> = {};
    for (const section of SECTIONS) {
      result[section] = this.merge(section, bySection.get(section));
    }
    return result;
  }

  private validate(section: Section, payload: Record<string, unknown>) {
    const defaults = DEFAULTS[section];
    const clean: Record<string, SettingValue> = {};
    for (const key of Object.keys(payload)) {
      if (!(key in defaults)) throw new BadRequestException(`El ajuste "${key}" no existe`);
      const value = payload[key];
      const expected = typeof defaults[key];
      if (typeof value !== expected) throw new BadRequestException(`El valor de "${key}" no es válido`);
      if (expected === 'number') {
        const rule = NUMBER_RULES[key];
        const number = value as number;
        if (!Number.isFinite(number) || number < rule.min || number > rule.max || (rule.integer && !Number.isInteger(number))) {
          throw new BadRequestException(`El valor de "${key}" debe estar entre ${rule.min} y ${rule.max}`);
        }
        clean[key] = number;
      } else if (expected === 'string') {
        const text = (value as string).trim();
        if (text.length > MAX_TEXT_LENGTH) {
          throw new BadRequestException(`El texto de "${key}" no puede superar los ${MAX_TEXT_LENGTH} caracteres`);
        }
        clean[key] = text;
      } else {
        clean[key] = value as boolean;
      }
    }
    return clean;
  }

  async update(clubId: number, sectionRaw: string, body: Record<string, unknown>, user: RequestUser) {
    await this.assertAccess(clubId, user);
    const section = SECTIONS.find((item) => item === sectionRaw);
    if (!section) throw new NotFoundException('Sección de ajustes no encontrada');

    const payload = body?.[section];
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new BadRequestException('Faltan los ajustes a guardar');
    }

    const clean = this.validate(section, payload as Record<string, unknown>);
    const existing = await this.prisma.club_Setting.findUnique({
      where: { idClub_section: { idClub: clubId, section } },
    });
    const data = { ...this.merge(section, existing?.data), ...clean } as Prisma.InputJsonObject;

    await this.prisma.club_Setting.upsert({
      where: { idClub_section: { idClub: clubId, section } },
      create: { idClub: clubId, section, data },
      update: { data, updatedAt: new Date() },
    });

    return { section, settings: data };
  }
}