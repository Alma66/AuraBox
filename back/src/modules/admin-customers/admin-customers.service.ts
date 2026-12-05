import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const HISTORY_LIMIT = 20;
const SUBSCRIPTIONS_LIMIT = 50;

@Injectable()
export class AdminCustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async getDetail(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        active: true,
        registrationDate: true,
        phoneNumber: true,
        city: true,
        province: true,
        country: true,
        acceptsNewsletter: true,
        balanceAvailable: true,
      },
    });
    if (!user) throw new NotFoundException('Cliente no encontrado');

    const [subscriptions, payments, shipments, reviews, paidAggregate, surveyAggregate] = await Promise.all([
      this.prisma.user_Subscriptions.findMany({
        where: { idUser: id },
        orderBy: { startDate: 'desc' },
        take: SUBSCRIPTIONS_LIMIT,
        select: {
          id: true,
          idSubscriptionTypes: true,
          subscriptionStatus: true,
          startDate: true,
          nextPaymentDate: true,
          monthlyAmountPaid: true,
          cancellationDate: true,
          cancellationReason: true,
        },
      }),
      this.prisma.payment.findMany({
        where: { idUser: id },
        orderBy: { paymentDate: 'desc' },
        take: HISTORY_LIMIT,
        select: { id: true, idClub: true, totalAmountPaid: true, paymentStatus: true, paymentDate: true },
      }),
      this.prisma.shipments.findMany({
        where: { idUser: id },
        orderBy: { id: 'desc' },
        take: HISTORY_LIMIT,
        select: { id: true, idClub: true, boxMonthYear: true, shipmentStatus: true, actualDeliveryDate: true },
      }),
      this.prisma.reviews.findMany({
        where: { idUser: id },
        orderBy: { reviewDate: 'desc' },
        take: HISTORY_LIMIT,
        select: { id: true, idClub: true, rating: true, title: true, reviewDate: true, isHidden: true },
      }),
      this.prisma.payment.aggregate({
        where: { idUser: id, paymentStatus: 'Exitoso' },
        _sum: { totalAmountPaid: true },
        _count: { _all: true },
      }),
      this.prisma.delivery_Survey.aggregate({
        where: { idUser: id },
        _avg: { overallRating: true },
        _count: { _all: true },
      }),
    ]);

    const [activeSubscriptions, problemShipments, reviewsTotal] = await Promise.all([
      this.prisma.user_Subscriptions.count({ where: { idUser: id, subscriptionStatus: 'Activa' } }),
      this.prisma.shipments.count({ where: { idUser: id, shipmentStatus: { in: ['Problema', 'Devuelto'] } } }),
      this.prisma.reviews.count({ where: { idUser: id } }),
    ]);

    const planIds = Array.from(new Set(subscriptions.map((item) => item.idSubscriptionTypes)));
    const plans = await this.prisma.subscription_Types.findMany({
      where: { id: { in: planIds } },
      select: { id: true, name: true, idClub: true },
    });
    const clubIds = Array.from(
      new Set([
        ...plans.map((plan) => plan.idClub),
        ...payments.map((payment) => payment.idClub),
        ...shipments.map((shipment) => shipment.idClub).filter((value): value is number => value !== null),
        ...reviews.map((review) => review.idClub),
      ]),
    );
    const clubs = await this.prisma.club.findMany({ where: { id: { in: clubIds } }, select: { id: true, name: true } });

    const planById = new Map(plans.map((plan) => [plan.id, plan] as [number, typeof plan]));
    const clubName = (clubId: number | null) => (clubId === null ? null : clubs.find((club) => club.id === clubId)?.name ?? null);
    const iso = (value: Date | null) => (value ? value.toISOString() : null);

    return {
      profile: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        active: user.active,
        registrationDate: user.registrationDate.toISOString(),
        phoneNumber: user.phoneNumber,
        city: user.city,
        province: user.province,
        country: user.country,
        acceptsNewsletter: user.acceptsNewsletter,
        balanceAvailable: user.balanceAvailable === null ? null : Number(user.balanceAvailable),
      },
      summary: {
        activeSubscriptions,
        totalPaid: Number(paidAggregate._sum.totalAmountPaid ?? 0),
        successfulPayments: paidAggregate._count._all,
        problemShipments,
        reviews: reviewsTotal,
        surveys: surveyAggregate._count._all,
        surveyAverage: surveyAggregate._avg.overallRating === null ? null : Number(surveyAggregate._avg.overallRating),
      },
      subscriptions: subscriptions.map((item) => {
        const plan = planById.get(item.idSubscriptionTypes);
        return {
          id: item.id,
          plan: plan?.name ?? 'Plan eliminado',
          club: clubName(plan?.idClub ?? null),
          status: item.subscriptionStatus,
          startDate: item.startDate.toISOString(),
          nextPaymentDate: iso(item.nextPaymentDate),
          monthlyAmount: item.monthlyAmountPaid === null ? null : Number(item.monthlyAmountPaid),
          cancellationDate: iso(item.cancellationDate),
          cancellationReason: item.cancellationReason,
        };
      }),
      payments: payments.map((item) => ({
        id: item.id,
        club: clubName(item.idClub),
        amount: Number(item.totalAmountPaid),
        status: item.paymentStatus,
        date: item.paymentDate.toISOString(),
      })),
      shipments: shipments.map((item) => ({
        id: item.id,
        club: clubName(item.idClub),
        boxMonthYear: item.boxMonthYear,
        status: item.shipmentStatus,
        deliveredAt: iso(item.actualDeliveryDate),
      })),
      reviews: reviews.map((item) => ({
        id: item.id,
        club: clubName(item.idClub),
        rating: item.rating,
        title: item.title,
        date: item.reviewDate.toISOString(),
        isHidden: item.isHidden,
      })),
      historyLimit: HISTORY_LIMIT,
    };
  }
}