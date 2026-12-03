import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

const MAX_RECIPIENTS = 500;

type PlanSnapshot = {
  id: number;
  idClub: number;
  name: string;
  active: boolean;
  basePrice: unknown;
};

const formatMoney = (value: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2,
  }).format(value);

const today = () => new Date().toISOString().slice(0, 10);

@Injectable()
export class WishlistAlertsService {
  private readonly logger = new Logger(WishlistAlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async recipients(planId: number): Promise<number[]> {
    const favorites = await this.prisma.favorites.findMany({
      where: { idSubscriptionTypes: planId },
      select: { idUser: true },
      take: MAX_RECIPIENTS,
    });
    if (favorites.length === 0) return [];

    const userIds = favorites.map((favorite) => favorite.idUser);
    const [subscribed, activeUsers] = await Promise.all([
      this.prisma.user_Subscriptions.findMany({
        where: {
          idSubscriptionTypes: planId,
          idUser: { in: userIds },
          subscriptionStatus: 'Activa' as any,
        },
        select: { idUser: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: userIds }, active: true },
        select: { id: true },
      }),
    ]);

    const subscribedIds = new Set(subscribed.map((item) => item.idUser));
    return activeUsers.map((user) => user.id).filter((id) => !subscribedIds.has(id));
  }

  private async dispatch(
    plan: { id: number; idClub: number },
    title: string,
    message: string,
    keyBase: string,
  ): Promise<number> {
    const userIds = await this.recipients(plan.id);
    let sent = 0;
    for (const idUser of userIds) {
      const created = await this.notifications.notify({
        idUser,
        type: 'wishlist',
        title,
        message,
        link: `/club/${plan.idClub}/plan/${plan.id}`,
        dedupeKey: `${keyBase}:${idUser}`,
      });
      if (created) sent += 1;
    }
    return sent;
  }

  async onPlanChanged(before: PlanSnapshot, after: PlanSnapshot): Promise<void> {
    try {
      if (!after.active) return;

      if (!before.active) {
        await this.dispatch(
          after,
          'Un plan de tu wishlist está disponible',
          `"${after.name}" volvió a estar disponible para suscribirte.`,
          `wishlist:available:${after.id}:${today()}`,
        );
        return;
      }

      const oldPrice = Number(before.basePrice);
      const newPrice = Number(after.basePrice);
      if (Number.isFinite(oldPrice) && Number.isFinite(newPrice) && newPrice < oldPrice) {
        await this.dispatch(
          after,
          'Bajó el precio de un plan de tu wishlist',
          `"${after.name}" pasó de ${formatMoney(oldPrice)} a ${formatMoney(newPrice)}.`,
          `wishlist:price:${after.id}:${newPrice}:${today()}`,
        );
      }
    } catch (error) {
      this.logger.error(`No se pudieron enviar las alertas del plan ${after.id}`, error as Error);
    }
  }

  async onBoxPublished(input: {
    idSubscriptionTypes: number;
    boxId: number;
    productName: string;
    deliveryMonthYear: string;
    publicationDate?: Date | null;
  }): Promise<void> {
    try {
      if (input.publicationDate && input.publicationDate.getTime() > Date.now()) return;

      const plan = await this.prisma.subscription_Types.findUnique({
        where: { id: input.idSubscriptionTypes },
        select: { id: true, idClub: true, name: true, active: true },
      });
      if (!plan || !plan.active) return;

      await this.dispatch(
        plan,
        'Novedades en un plan de tu wishlist',
        `"${plan.name}" sumó "${input.productName}" a la caja de ${input.deliveryMonthYear}.`,
        `wishlist:box:${input.boxId}`,
      );
    } catch (error) {
      this.logger.error(`No se pudieron enviar las alertas de la caja ${input.boxId}`, error as Error);
    }
  }
}