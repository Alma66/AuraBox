import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePromotionDto, APPLICABLE_PROMOTION_TYPES } from './dto/create-promotion.dto';
import { UpdatePromotionDto } from './dto/update-promotion.dto';

type RequestUser = { id: number; role: string };

const ARGENTINA_OFFSET_MS = 3 * 60 * 60 * 1000;

const startOfDay = (day: string) => new Date(`${day.slice(0, 10)}T00:00:00-03:00`);
const endOfDay = (day: string) => new Date(`${day.slice(0, 10)}T23:59:59.999-03:00`);
const dayOf = (date: Date | null | undefined) =>
  date ? new Date(date.getTime() - ARGENTINA_OFFSET_MS).toISOString().slice(0, 10) : null;
const todayInArgentina = () => new Date(Date.now() - ARGENTINA_OFFSET_MS).toISOString().slice(0, 10);

function sanitize(promo: any) {
  if (!promo) return promo;
  if (promo.discountPercentage !== undefined && promo.discountPercentage !== null) {
    try { promo.discountPercentage = promo.discountPercentage.toString(); } catch {}
  }
  if (promo.startDate instanceof Date) promo.startDate = promo.startDate.toISOString();
  if (promo.endDate instanceof Date) promo.endDate = promo.endDate.toISOString();
  if (promo.createdAt instanceof Date) promo.createdAt = promo.createdAt.toISOString();
  return promo;
}

@Injectable()
export class PromotionService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertClubAccess(idClub: number, user: RequestUser) {
    if (user.role === 'admin') return;
    const assoc = await this.prisma.entrepreneur_Club.findFirst({
      where: { idClub, idEntrepreneurs: user.id },
    });
    if (!assoc) throw new ForbiddenException('No tenés acceso a este club');
  }

  private async assertRules(
    idClub: number,
    rules: {
      promotionType: string;
      discountPercentage: number | null;
      couponCode: string | null;
      idSubscriptionTypes: number | null;
      startDay: string | null;
      endDay: string | null;
    },
    ignoreId?: number,
  ) {
    if (rules.promotionType === 'Descuento_Temporal' || rules.promotionType === 'Cupon_Proxima') {
      if (!rules.discountPercentage) throw new BadRequestException('Indicá el porcentaje de descuento');
    }
    if (rules.promotionType === 'Cupon_Proxima' && !rules.couponCode) {
      throw new BadRequestException('Indicá el código del cupón');
    }
    if (rules.startDay && rules.endDay && rules.endDay < rules.startDay) {
      throw new BadRequestException('La fecha de fin no puede ser anterior a la fecha de inicio');
    }
    if (rules.endDay && rules.endDay < todayInArgentina()) {
      throw new BadRequestException('La fecha de fin ya pasó. Elegí una fecha de hoy en adelante');
    }
    if (rules.idSubscriptionTypes) {
      const plan = await this.prisma.subscription_Types.findUnique({ where: { id: rules.idSubscriptionTypes } });
      if (!plan || plan.idClub !== idClub) {
        throw new BadRequestException('La suscripción elegida no pertenece a este club');
      }
    }
    if (rules.promotionType === 'Cupon_Proxima' && rules.couponCode) {
      const duplicate = await this.prisma.promotion.findFirst({
        where: {
          couponCode: { equals: rules.couponCode, mode: 'insensitive' },
          ...(ignoreId ? { id: { not: ignoreId } } : {}),
        },
      });
      if (duplicate) throw new ConflictException('Ya existe un cupón con ese código. Elegí otro.');
    }
  }

  private rethrowDuplicate(error: any): never {
    if (error?.code === 'P2002') throw new ConflictException('Ya existe un cupón con ese código. Elegí otro.');
    throw error;
  }

  async create(dto: CreatePromotionDto, user: RequestUser) {
    const club = await this.prisma.club.findUnique({ where: { id: dto.idClub } });
    if (!club) throw new NotFoundException('Club no encontrado');
    await this.assertClubAccess(dto.idClub, user);

    const isFreeShipping = dto.promotionType === 'Envio_Gratis';
    const isCoupon = dto.promotionType === 'Cupon_Proxima';

    await this.assertRules(dto.idClub, {
      promotionType: dto.promotionType,
      discountPercentage: dto.discountPercentage ?? null,
      couponCode: isCoupon ? dto.couponCode ?? null : null,
      idSubscriptionTypes: dto.idSubscriptionTypes || null,
      startDay: dto.startDate ? dto.startDate.slice(0, 10) : null,
      endDay: dto.endDate ? dto.endDate.slice(0, 10) : null,
    });

    try {
      const created = await this.prisma.promotion.create({
        data: {
          idClub: dto.idClub,
          name: dto.name,
          description: dto.description || null,
          promotionType: dto.promotionType,
          discountPercentage: isFreeShipping ? null : dto.discountPercentage ?? null,
          idSubscriptionTypes: dto.idSubscriptionTypes || null,
          freeShipping: isFreeShipping,
          couponCode: isCoupon ? dto.couponCode ?? null : null,
          startDate: dto.startDate ? startOfDay(dto.startDate) : null,
          endDate: dto.endDate ? endOfDay(dto.endDate) : null,
          active: dto.active ?? true,
          createdBy: user.id,
        },
      });
      return sanitize(created);
    } catch (error) {
      this.rethrowDuplicate(error);
    }
  }

  async findByClub(idClub: number, user: RequestUser) {
    await this.assertClubAccess(idClub, user);
    const promos = await this.prisma.promotion.findMany({
      where: { idClub, promotionType: { in: [...APPLICABLE_PROMOTION_TYPES] as any } },
      orderBy: { createdAt: 'desc' },
    });
    return promos.map(sanitize);
  }

  async findOne(id: number, user: RequestUser) {
    const promo = await this.prisma.promotion.findUnique({ where: { id } });
    if (!promo) throw new NotFoundException('Promoción no encontrada');
    await this.assertClubAccess(promo.idClub, user);
    return sanitize(promo);
  }

  async update(id: number, dto: UpdatePromotionDto, user: RequestUser) {
    const existing = await this.prisma.promotion.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Promoción no encontrada');
    await this.assertClubAccess(existing.idClub, user);

    const targetIdClub = user.role === 'admin' && dto.idClub ? dto.idClub : existing.idClub;
    const promotionType = (dto.promotionType ?? existing.promotionType) as string;
    const isFreeShipping = promotionType === 'Envio_Gratis';
    const isCoupon = promotionType === 'Cupon_Proxima';

    const raw = dto as {
      description?: string | null;
      startDate?: string | null;
      endDate?: string | null;
      idSubscriptionTypes?: number | null;
      couponCode?: string | null;
      discountPercentage?: number | null;
    };

    const discountPercentage =
      raw.discountPercentage === undefined
        ? existing.discountPercentage === null ? null : Number(existing.discountPercentage)
        : raw.discountPercentage;
    const idSubscriptionTypes =
      raw.idSubscriptionTypes === undefined ? existing.idSubscriptionTypes : raw.idSubscriptionTypes || null;
    const couponCode = raw.couponCode === undefined ? existing.couponCode : raw.couponCode || null;
    const startDay = raw.startDate === undefined ? dayOf(existing.startDate) : raw.startDate ? raw.startDate.slice(0, 10) : null;
    const endDay = raw.endDate === undefined ? dayOf(existing.endDate) : raw.endDate ? raw.endDate.slice(0, 10) : null;

    const endChanged = raw.endDate !== undefined && endDay !== dayOf(existing.endDate);
    await this.assertRules(
      targetIdClub,
      {
        promotionType,
        discountPercentage: isFreeShipping ? null : discountPercentage,
        couponCode: isCoupon ? couponCode : null,
        idSubscriptionTypes,
        startDay,
        endDay: endChanged || dto.active === true ? endDay : null,
      },
      id,
    );

    try {
      const updated = await this.prisma.promotion.update({
        where: { id },
        data: {
          idClub: targetIdClub,
          name: dto.name ?? existing.name,
          description: raw.description === undefined ? existing.description : raw.description || null,
          promotionType: promotionType as any,
          discountPercentage: isFreeShipping ? null : discountPercentage,
          idSubscriptionTypes,
          freeShipping: isFreeShipping,
          couponCode: isCoupon ? couponCode : null,
          startDate: raw.startDate === undefined ? existing.startDate : raw.startDate ? startOfDay(raw.startDate) : null,
          endDate: raw.endDate === undefined ? existing.endDate : raw.endDate ? endOfDay(raw.endDate) : null,
          active: dto.active ?? existing.active,
        },
      });
      return sanitize(updated);
    } catch (error) {
      this.rethrowDuplicate(error);
    }
  }

  async toggleActive(id: number, active: boolean, user: RequestUser) {
    const existing = await this.prisma.promotion.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Promoción no encontrada');
    await this.assertClubAccess(existing.idClub, user);
    const updated = await this.prisma.promotion.update({ where: { id }, data: { active } });
    return sanitize(updated);
  }

  async remove(id: number, user: RequestUser) {
    const existing = await this.prisma.promotion.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Promoción no encontrada');
    await this.assertClubAccess(existing.idClub, user);
    await this.prisma.promotion.delete({ where: { id } });
    return { message: 'Promoción eliminada correctamente' };
  }
}