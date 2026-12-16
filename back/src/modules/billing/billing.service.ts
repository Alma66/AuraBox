import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { MIN_PLAN_PRICE, codeFromMethodName, splitPayment } from '../payments/payments.constants';
import { nextFutureDate, priceFor } from '../../common/utils/billing';
import { courierFee } from '../../common/utils/shipping';
import { NotificationsService } from '../notifications/notifications.service';

const RUN_EVERY_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 15 * 1000;
const BATCH_SIZE = 500;

export interface BillingOmission {
  idSubscription: number;
  reason: string;
}

export interface BillingRunResult {
  renewed: number;
  scheduled: number;
  skipped: number;
  omitted: BillingOmission[];
}

const EMPTY_RESULT = (): BillingRunResult => ({ renewed: 0, scheduled: 0, skipped: 0, omitted: [] });

@Injectable()
export class BillingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BillingService.name);
  private timer: NodeJS.Timeout | null = null;
  private firstRun: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    if (process.env.BILLING_CRON === 'off') return;
    this.firstRun = setTimeout(() => this.run(), FIRST_RUN_DELAY_MS);
    this.timer = setInterval(() => this.run(), RUN_EVERY_MS);
    this.firstRun.unref();
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.firstRun) clearTimeout(this.firstRun);
    if (this.timer) clearInterval(this.timer);
  }

  async run(): Promise<BillingRunResult> {
    if (this.running) return EMPTY_RESULT();
    this.running = true;
    try {
      const result = await this.processDueRenewals();
      if (result.renewed > 0 || result.scheduled > 0 || result.skipped > 0) {
        this.logger.log(`Cobros: ${result.renewed} renovados, ${result.scheduled} programados, ${result.skipped} omitidos`);
        result.omitted.forEach((item) => this.logger.warn(`Suscripción #${item.idSubscription} omitida: ${item.reason}`));
      }
      return result;
    } catch (error) {
      this.logger.error('Error al procesar los cobros recurrentes', error as Error);
      return EMPTY_RESULT();
    } finally {
      this.running = false;
    }
  }

  async processDueRenewals(): Promise<BillingRunResult> {
    const now = new Date();
    let renewed = 0;
    let scheduled = 0;
    const omitted: BillingOmission[] = [];
    const omit = (idSubscription: number, reason: string) => omitted.push({ idSubscription, reason });

    const legacy = await this.prisma.user_Subscriptions.findMany({
      where: { subscriptionStatus: 'Activa' as any, nextPaymentDate: null },
      take: BATCH_SIZE,
    });
    const due = await this.prisma.user_Subscriptions.findMany({
      where: { subscriptionStatus: 'Activa' as any, nextPaymentDate: { lte: now } },
      orderBy: { nextPaymentDate: 'asc' },
      take: BATCH_SIZE,
    });
    if (legacy.length === 0 && due.length === 0) return EMPTY_RESULT();

    const all = [...legacy, ...due];
    const plans = await this.prisma.subscription_Types.findMany({
      where: { id: { in: Array.from(new Set(all.map((sub) => sub.idSubscriptionTypes))) } },
    });
    const clubs = await this.prisma.club.findMany({
      where: { id: { in: Array.from(new Set(plans.map((plan) => plan.idClub))) } },
    });
    const methodIds = Array.from(
      new Set(all.map((sub) => sub.idPaymentMethods).filter((id): id is number => typeof id === 'number')),
    );
    const methods = methodIds.length
      ? await this.prisma.payment_Methods.findMany({ where: { id: { in: methodIds } } })
      : [];

    const planById = new Map(plans.map((plan) => [plan.id, plan] as [number, typeof plan]));
    const clubById = new Map(clubs.map((club) => [club.id, club] as [number, typeof club]));
    const methodById = new Map(methods.map((method) => [method.id, method] as [number, typeof method]));

    const dueUserIds = Array.from(new Set(all.map((sub) => sub.idUser)));
    const dueClubIds = clubs.map((club) => club.id);
    const preferences = dueClubIds.length
      ? await this.prisma.user_Courier_Preference.findMany({
          where: { idUser: { in: dueUserIds }, idClub: { in: dueClubIds }, active: true },
        })
      : [];
    const clubCouriers = dueClubIds.length
      ? await this.prisma.club_Courier.findMany({ where: { idClub: { in: dueClubIds }, active: true } })
      : [];
    const courierIds = Array.from(new Set(clubCouriers.map((link) => link.idCourier)));
    const couriers = courierIds.length
      ? await this.prisma.courier.findMany({ where: { id: { in: courierIds }, active: true } })
      : [];
    const courierById = new Map(couriers.map((courier) => [courier.id, courier] as [number, typeof courier]));

    const shippingFeeFor = (idUser: number, idClub: number) => {
      const chosen = preferences.filter((pref) => pref.idUser === idUser && pref.idClub === idClub);
      for (const pref of chosen) {
        const link = clubCouriers.find((item) => item.idClub === idClub && item.idCourier === pref.idCourier);
        const courier = courierById.get(pref.idCourier);
        if (link && courier) return courierFee(courier.isInternal, link.baseFee);
      }
      return 0;
    };

    for (const sub of legacy) {
      const plan = planById.get(sub.idSubscriptionTypes);
      if (!plan) {
        omit(sub.id, 'El plan de la suscripción ya no existe');
        continue;
      }
      const next = nextFutureDate(sub.startDate, plan.frequency, now);
      if (!next) {
        omit(sub.id, 'No se pudo calcular la próxima fecha de cobro');
        continue;
      }
      const result = await this.prisma.user_Subscriptions.updateMany({
        where: { id: sub.id, nextPaymentDate: null },
        data: { nextPaymentDate: next },
      });
      if (result.count === 1) scheduled += 1;
    }

    for (const sub of due) {
      const plan = planById.get(sub.idSubscriptionTypes);
      const club = plan ? clubById.get(plan.idClub) : undefined;
      const dueDate = sub.nextPaymentDate;
      if (!plan) {
        omit(sub.id, 'El plan de la suscripción ya no existe');
        continue;
      }
      if (!club) {
        omit(sub.id, 'El club del plan ya no existe');
        continue;
      }
      if (!dueDate) {
        omit(sub.id, 'La suscripción no tiene fecha de cobro');
        continue;
      }
      if (club.clubStatus !== 'APROBADO') {
        omit(sub.id, `El club "${club.name}" no está aprobado`);
        continue;
      }

      const next = nextFutureDate(dueDate, plan.frequency, now);
      const method = sub.idPaymentMethods ? methodById.get(sub.idPaymentMethods) : undefined;
      const code = method ? codeFromMethodName(method.method) : null;
      const isCash = code === 'efectivo';
      const planAmount = priceFor(plan, code);
      if (!next) {
        omit(sub.id, 'No se pudo calcular la próxima fecha de cobro');
        continue;
      }
      if (!Number.isFinite(planAmount) || planAmount <= MIN_PLAN_PRICE) {
        omit(sub.id, `El precio del plan "${plan.name}" no supera el mínimo de $${MIN_PLAN_PRICE}`);
        continue;
      }
      const amount = planAmount + shippingFeeFor(sub.idUser, plan.idClub);
      const split = splitPayment({ planAmount, totalAmount: amount, code });

      const charged = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.user_Subscriptions.updateMany({
          where: { id: sub.id, subscriptionStatus: 'Activa' as any, nextPaymentDate: dueDate },
          data: {
            nextPaymentDate: next,
            ...(isCash ? {} : { lastPaymentDate: now, monthlyAmountPaid: String(amount) }),
          },
        });
        if (claimed.count !== 1) return false;

        await tx.payment.create({
          data: {
            idUserSubscription: sub.id,
            idUser: sub.idUser,
            idClub: plan.idClub,
            idPaymentMethods: sub.idPaymentMethods ?? undefined,
            idGatewayTransaction: isCash ? null : `SIM-R-${now.getTime()}-${sub.id}`,
            totalAmountPaid: String(amount),
            clubAmount: String(split.clubAmount),
            commissionAmount: String(split.commission),
            paymentDate: now,
            paymentStatus: (isCash ? 'Pendiente' : 'Exitoso') as any,
          },
        });
        return true;
      });

      if (charged) {
        renewed += 1;
        const formatted = amount.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
        void this.notifications.notify({
          idUser: sub.idUser,
          type: 'renewal',
          title: isCash ? 'Nueva caja a pagar en efectivo' : 'Se renovó tu suscripción',
          message: isCash
            ? `Tu suscripción a "${plan.name}" se renovó. Abonás $${formatted} en efectivo cuando recibas tu caja.`
            : `Te cobramos $${formatted} por tu suscripción a "${plan.name}". Próximo cobro: ${next.toLocaleDateString('es-AR')}.`,
          link: '/customer/subscriptions',
          dedupeKey: `renewal-charged:${sub.id}:${dueDate.toISOString().slice(0, 10)}`,
        });
      } else {
        omit(sub.id, 'La suscripción ya fue procesada por otro proceso');
      }
    }
    return { renewed, scheduled, skipped: omitted.length, omitted };
  }
}