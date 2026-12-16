import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const PAGE_SIZE = 20;

export const CUSTOMER_SECTIONS = ['subscriptions', 'payments', 'shipments', 'reviews'] as const;
export type CustomerSection = (typeof CUSTOMER_SECTIONS)[number];

const iso = (value: Date | null) => (value ? value.toISOString() : null);

@Injectable()
export class AdminCustomersService {
  constructor(private readonly prisma: PrismaService) {}

  private async clubNames(ids: Array<number | null>) {
    const clubIds = Array.from(new Set(ids.filter((value): value is number => value !== null)));
    if (clubIds.length === 0) return new Map<number, string>();
    const clubs = await this.prisma.club.findMany({ where: { id: { in: clubIds } }, select: { id: true, name: true } });
    return new Map(clubs.map((club) => [club.id, club.name] as [number, string]));
  }

  private async subscriptionsPage(idUser: number, offset: number) {
    const subscriptions = await this.prisma.user_Subscriptions.findMany({
      where: { idUser },
      orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: PAGE_SIZE,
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
    });
    const planIds = Array.from(new Set(subscriptions.map((item) => item.idSubscriptionTypes)));
    const plans = planIds.length
      ? await this.prisma.subscription_Types.findMany({
          where: { id: { in: planIds } },
          select: { id: true, name: true, idClub: true },
        })
      : [];
    const planById = new Map(plans.map((plan) => [plan.id, plan] as [number, typeof plan]));
    const names = await this.clubNames(plans.map((plan) => plan.idClub));

    return subscriptions.map((item) => {
      const plan = planById.get(item.idSubscriptionTypes);
      return {
        id: item.id,
        plan: plan?.name ?? 'Plan eliminado',
        club: plan ? names.get(plan.idClub) ?? null : null,
        status: item.subscriptionStatus,
        startDate: item.startDate.toISOString(),
        nextPaymentDate: iso(item.nextPaymentDate),
        monthlyAmount: item.monthlyAmountPaid === null ? null : Number(item.monthlyAmountPaid),
        cancellationDate: iso(item.cancellationDate),
        cancellationReason: item.cancellationReason,
      };
    });
  }

  private async paymentsPage(idUser: number, offset: number) {
    const payments = await this.prisma.payment.findMany({
      where: { idUser },
      orderBy: [{ paymentDate: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: PAGE_SIZE,
      select: { id: true, idClub: true, totalAmountPaid: true, paymentStatus: true, paymentDate: true },
    });
    const names = await this.clubNames(payments.map((payment) => payment.idClub));
    return payments.map((item) => ({
      id: item.id,
      club: names.get(item.idClub) ?? null,
      amount: Number(item.totalAmountPaid),
      status: item.paymentStatus,
      date: item.paymentDate.toISOString(),
    }));
  }

  private async shipmentsPage(idUser: number, offset: number) {
    const shipments = await this.prisma.shipments.findMany({
      where: { idUser },
      orderBy: { id: 'desc' },
      skip: offset,
      take: PAGE_SIZE,
      select: { id: true, idClub: true, boxMonthYear: true, shipmentStatus: true, actualDeliveryDate: true },
    });
    const names = await this.clubNames(shipments.map((shipment) => shipment.idClub));
    return shipments.map((item) => ({
      id: item.id,
      club: item.idClub === null ? null : names.get(item.idClub) ?? null,
      boxMonthYear: item.boxMonthYear,
      status: item.shipmentStatus,
      deliveredAt: iso(item.actualDeliveryDate),
    }));
  }

  private async reviewsPage(idUser: number, offset: number) {
    const reviews = await this.prisma.reviews.findMany({
      where: { idUser },
      orderBy: [{ reviewDate: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: PAGE_SIZE,
      select: { id: true, idClub: true, rating: true, title: true, reviewDate: true, isHidden: true },
    });
    const names = await this.clubNames(reviews.map((review) => review.idClub));
    return reviews.map((item) => ({
      id: item.id,
      club: names.get(item.idClub) ?? null,
      rating: item.rating,
      title: item.title,
      date: item.reviewDate.toISOString(),
      isHidden: item.isHidden,
    }));
  }

  async getSection(id: number, section: string, offset: number) {
    if (!(CUSTOMER_SECTIONS as readonly string[]).includes(section)) {
      throw new BadRequestException('Sección inválida');
    }
    const exists = await this.prisma.user.count({ where: { id } });
    if (exists === 0) throw new NotFoundException('Cliente no encontrado');

    if (section === 'subscriptions') return this.subscriptionsPage(id, offset);
    if (section === 'payments') return this.paymentsPage(id, offset);
    if (section === 'shipments') return this.shipmentsPage(id, offset);
    return this.reviewsPage(id, offset);
  }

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
      this.subscriptionsPage(id, 0),
      this.paymentsPage(id, 0),
      this.shipmentsPage(id, 0),
      this.reviewsPage(id, 0),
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
      subscriptions,
      payments,
      shipments,
      reviews,
      pageSize: PAGE_SIZE,
    };
  }
}