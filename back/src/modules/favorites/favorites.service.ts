import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateFavoriteDto } from './dto/create-favorite.dto';
import { UpdateFavoriteDto } from './dto/update-favorite.dto';

function sanitize(favorite: any) {
  if (!favorite) return favorite;
  if (favorite.dateAdded instanceof Date) favorite.dateAdded = favorite.dateAdded.toISOString();
  return favorite;
}

function mapPlan(p: any) {
  let includes: string[] = [];
  if (p.includes) {
    try {
      includes = JSON.parse(p.includes);
    } catch {
      includes = [];
    }
  }
  return {
    planId: p.id,
    name: p.name,
    description: p.description,
    price: p.basePrice ? Number(p.basePrice) : 0,
    currency: 'ARS',
    deliveryFrequency: p.frequency,
    image: p.imageUrl ?? '',
    includes,
    active: p.active,
    cashDiscount: p.cashDiscount ? Number(p.cashDiscount) : 0,
    transferDiscount: p.transferDiscount ? Number(p.transferDiscount) : 0,
  };
}

const OPEN_SUBSCRIPTION_STATUSES = ['Activa', 'Pausada', 'Pendiente_Pago'] as any[];

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  private async subscribedPlanIds(idUser: number, planIds?: number[]) {
    const subscriptions = await this.prisma.user_Subscriptions.findMany({
      where: {
        idUser,
        subscriptionStatus: { in: OPEN_SUBSCRIPTION_STATUSES },
        ...(planIds ? { idSubscriptionTypes: { in: planIds } } : {}),
      },
      select: { idSubscriptionTypes: true },
    });
    return new Set(subscriptions.map((item) => item.idSubscriptionTypes));
  }

  async create(dto: CreateFavoriteDto & { idUser: number }) {
    const user = await this.prisma.user.findUnique({ where: { id: dto.idUser } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    const plan = await this.prisma.subscription_Types.findUnique({ where: { id: dto.idSubscriptionTypes } });
    if (!plan) throw new NotFoundException('Plan de suscripción no encontrado');
    const club = await this.prisma.club.findUnique({ where: { id: plan.idClub } });
    if (!plan.active || !club || club.clubStatus !== 'APROBADO') {
      throw new BadRequestException('Este plan no está disponible');
    }
    const subscribed = await this.subscribedPlanIds(dto.idUser, [dto.idSubscriptionTypes]);
    if (subscribed.has(dto.idSubscriptionTypes)) throw new BadRequestException('Ya estás suscripto a este plan');
    const existing = await this.prisma.favorites.findFirst({
      where: { idUser: dto.idUser, idSubscriptionTypes: dto.idSubscriptionTypes },
    });
    if (existing) throw new BadRequestException('Ya tienes este plan en favoritos');
    const created = await this.prisma.favorites.create({
      data: {
        idUser: dto.idUser,
        idSubscriptionTypes: dto.idSubscriptionTypes,
        dateAdded: dto.dateAdded ? new Date(dto.dateAdded) : new Date(),
      },
    });
    return sanitize(created);
  }

  async toggle(idUser: number, idSubscriptionTypes: number) {
    const plan = await this.prisma.subscription_Types.findUnique({ where: { id: idSubscriptionTypes } });
    if (!plan) throw new NotFoundException('Plan de suscripción no encontrado');
    const existing = await this.prisma.favorites.findFirst({ where: { idUser, idSubscriptionTypes } });
    if (existing) {
      await this.prisma.favorites.delete({ where: { id: existing.id } });
      return { isFavorite: false };
    }
    const club = await this.prisma.club.findUnique({ where: { id: plan.idClub } });
    if (!plan.active || !club || club.clubStatus !== 'APROBADO') {
      throw new BadRequestException('Este plan no está disponible');
    }
    const subscribed = await this.subscribedPlanIds(idUser, [idSubscriptionTypes]);
    if (subscribed.has(idSubscriptionTypes)) throw new BadRequestException('Ya estás suscripto a este plan');
    await this.prisma.favorites.create({ data: { idUser, idSubscriptionTypes, dateAdded: new Date() } });
    return { isFavorite: true };
  }

  async check(idUser: number, idSubscriptionTypes: number) {
    const existing = await this.prisma.favorites.findFirst({ where: { idUser, idSubscriptionTypes } });
    if (!existing) return { isFavorite: false };
    const subscribed = await this.subscribedPlanIds(idUser, [idSubscriptionTypes]);
    if (subscribed.has(idSubscriptionTypes)) {
      await this.prisma.favorites.delete({ where: { id: existing.id } });
      return { isFavorite: false };
    }
    return { isFavorite: true };
  }

  async findAll() {
    const favorites = await this.prisma.favorites.findMany({ orderBy: { dateAdded: 'desc' } });
    return favorites.map(sanitize);
  }

  async findOne(id: number) {
    const favorite = await this.prisma.favorites.findUnique({ where: { id } });
    if (!favorite) throw new NotFoundException('Favorito no encontrado');
    return sanitize(favorite);
  }

  async findByUserEnriched(idUser: number) {
    let favorites = await this.prisma.favorites.findMany({
      where: { idUser },
      orderBy: { dateAdded: 'desc' },
    });
    if (favorites.length === 0) return [];

    const subscribed = await this.subscribedPlanIds(idUser, favorites.map((f) => f.idSubscriptionTypes));
    if (subscribed.size > 0) {
      await this.prisma.favorites.deleteMany({
        where: { idUser, idSubscriptionTypes: { in: Array.from(subscribed) } },
      });
      favorites = favorites.filter((f) => !subscribed.has(f.idSubscriptionTypes));
      if (favorites.length === 0) return [];
    }

    const planIds = favorites.map((f) => f.idSubscriptionTypes);
    const plans = await this.prisma.subscription_Types.findMany({ where: { id: { in: planIds } } });
    const plansById = new Map(plans.map((p) => [p.id, p]));

    const clubIds = [...new Set(plans.map((p) => p.idClub))];
    const clubs = await this.prisma.club.findMany({ where: { id: { in: clubIds } } });
    const clubsById = new Map(clubs.map((c) => [c.id, c]));

    return favorites
      .map((fav) => {
        const plan = plansById.get(fav.idSubscriptionTypes);
        if (!plan) return null;
        const club = clubsById.get(plan.idClub);
        if (!club) return null;
        if (!plan.active || club.clubStatus !== 'APROBADO') return null;
        return {
          favoriteId: fav.id,
          idSubscriptionTypes: fav.idSubscriptionTypes,
          dateAdded: fav.dateAdded.toISOString(),
          plan: mapPlan(plan),
          club: {
            id: club.id,
            name: club.name,
            logoUrl: club.logoUrl,
            slogan: club.slogan,
          },
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null);
  }

  async findByPlan(idSubscriptionTypes: number) {
    const favorites = await this.prisma.favorites.findMany({
      where: { idSubscriptionTypes },
      orderBy: { dateAdded: 'desc' },
    });
    return favorites.map(sanitize);
  }

  async findByPlanForRequester(idSubscriptionTypes: number, user: { id: number; role: string }) {
    if (user.role !== 'admin') {
      const plan = await this.prisma.subscription_Types.findUnique({ where: { id: idSubscriptionTypes } });
      if (!plan) throw new NotFoundException('Plan de suscripción no encontrado');
      const link = await this.prisma.entrepreneur_Club.findFirst({
        where: { idClub: plan.idClub, idEntrepreneurs: user.id },
      });
      if (!link) throw new ForbiddenException('No tenés acceso a este plan');
    }
    return this.findByPlan(idSubscriptionTypes);
  }

  async update(id: number, dto: UpdateFavoriteDto) {
    const favorite = await this.prisma.favorites.findUnique({ where: { id } });
    if (!favorite) throw new NotFoundException('Favorito no encontrado');
    const updated = await this.prisma.favorites.update({
      where: { id },
      data: {
        ...dto,
        dateAdded: dto.dateAdded ? new Date(dto.dateAdded) : favorite.dateAdded,
      },
    });
    return sanitize(updated);
  }

  async remove(id: number) {
    const favorite = await this.prisma.favorites.findUnique({ where: { id } });
    if (!favorite) throw new NotFoundException('Favorito no encontrado');
    await this.prisma.favorites.delete({ where: { id } });
    return { message: 'Favorito eliminado correctamente' };
  }
}