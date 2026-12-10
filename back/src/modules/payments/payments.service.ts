import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { MIN_PLAN_PRICE, PaymentMethodCode, codeFromMethodName, splitPayment } from './payments.constants';


function sanitize(payment: any) {
  if (!payment) return payment;
  ['totalAmountPaid', 'clubAmount', 'commissionAmount'].forEach((k) => {
    if (payment[k] !== undefined && payment[k] !== null) {
      try {
        payment[k] = (payment[k] as any).toString();
      } catch {}
    }
  });
  if (payment.paymentDate instanceof Date) payment.paymentDate = payment.paymentDate.toISOString();
  return payment;
}

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertClubAccess(idClub: number, user: { id: number; role: string }) {
    if (user.role === 'admin') return;
    const assoc = await this.prisma.entrepreneur_Club.findFirst({
      where: { idClub, idEntrepreneurs: user.id },
    });
    if (!assoc) throw new ForbiddenException('No tenés acceso a este club');
  }

  async create(dto: CreatePaymentDto) {
    const sub = await this.prisma.user_Subscriptions.findUnique({ where: { id: dto.idUserSubscription } });
    if (!sub) throw new NotFoundException('Suscripción no encontrada');

    if (sub.idUser !== dto.idUser) {
      throw new BadRequestException('La suscripción no pertenece al usuario indicado');
    }

    const user = await this.prisma.user.findUnique({ where: { id: dto.idUser } });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    const club = await this.prisma.club.findUnique({ where: { id: dto.idClub } });
    if (!club) throw new NotFoundException('Club no encontrado');

    const subType = await this.prisma.subscription_Types.findUnique({ where: { id: sub.idSubscriptionTypes } });
    if (!subType || subType.idClub !== dto.idClub) {
      throw new BadRequestException('El club no coincide con el de la suscripción');
    }

    let methodCode: PaymentMethodCode | null = null;
    if (dto.idPaymentMethods) {
      const pm = await this.prisma.payment_Methods.findUnique({ where: { id: dto.idPaymentMethods } });
      if (!pm) throw new NotFoundException('Método de pago no encontrado');
      methodCode = codeFromMethodName(pm.method);
    }

    const totalAmountPaid = Number(dto.totalAmountPaid);
    if (!Number.isFinite(totalAmountPaid) || totalAmountPaid <= MIN_PLAN_PRICE) {
      throw new BadRequestException(`El monto debe ser mayor a $${MIN_PLAN_PRICE}`);
    }
    const { commission: commissionAmount, clubAmount } = splitPayment({
      planAmount: totalAmountPaid,
      totalAmount: totalAmountPaid,
      code: methodCode,
    });

    const data: any = {
      idUserSubscription: dto.idUserSubscription,
      idUser: dto.idUser,
      idClub: dto.idClub,
      paymentDate: dto.paymentDate ? new Date(dto.paymentDate) : new Date(),
      paymentStatus: dto.paymentStatus,
      totalAmountPaid: String(totalAmountPaid),
      clubAmount: String(clubAmount),
      commissionAmount: String(commissionAmount),
    };

    if (dto.idGatewayTransaction !== undefined && dto.idGatewayTransaction !== null) {
      data.idGatewayTransaction = String(dto.idGatewayTransaction);
    }

    if (dto.idPaymentMethods !== undefined) data.idPaymentMethods = dto.idPaymentMethods;

    const created = await this.prisma.payment.create({ data });
    return sanitize(created);
  }

  async findAll() {
    const payments = await this.prisma.payment.findMany({
      orderBy: { paymentDate: 'desc' },
    });
    return payments.map(sanitize);
  }

  async findOneForUser(id: number, user: { id: number; role: string }) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Pago no encontrado');

    if (user.role === 'admin') return sanitize(payment);
    if (user.role === 'customer' && payment.idUser === user.id) return sanitize(payment);
    if (user.role === 'entrepreneur') {
      await this.assertClubAccess(payment.idClub, user);
      return sanitize(payment);
    }
    throw new ForbiddenException('No autorizado para ver este pago');
  }

  async findByUser(idUser: number) {
    const payments = await this.prisma.payment.findMany({
      where: { idUser },
      orderBy: { paymentDate: 'desc' },
    });
    return payments.map(sanitize);
  }

   async findByClub(idClub: number, user: { id: number; role: string }) {
    await this.assertClubAccess(idClub, user);
    const payments = await this.prisma.payment.findMany({
      where: { idClub },
      orderBy: { paymentDate: 'desc' },
    });
    const methodIds = Array.from(
      new Set(payments.map((p) => p.idPaymentMethods).filter((id): id is number => typeof id === 'number')),
    );
    const methods = methodIds.length
      ? await this.prisma.payment_Methods.findMany({ where: { id: { in: methodIds } } })
      : [];
    const codeById = new Map(methods.map((m) => [m.id, codeFromMethodName(m.method)] as [number, string | null]));
    return payments.map((p) => ({
      ...sanitize(p),
      paymentMethodCode: p.idPaymentMethods ? (codeById.get(p.idPaymentMethods) ?? null) : null,
    }));
  }

  async update(id: number, dto: UpdatePaymentDto) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Pago no encontrado');

    const data: any = {};

    if (dto.paymentDate !== undefined) {
      data.paymentDate = dto.paymentDate ? new Date(dto.paymentDate) : payment.paymentDate;
    }

    if (dto.paymentStatus !== undefined) data.paymentStatus = dto.paymentStatus;
    if (dto.idUserSubscription !== undefined) data.idUserSubscription = dto.idUserSubscription;
    if (dto.idUser !== undefined) data.idUser = dto.idUser;
    if (dto.idClub !== undefined) data.idClub = dto.idClub;

    if (dto.idGatewayTransaction !== undefined && dto.idGatewayTransaction !== null) {
      data.idGatewayTransaction = String(dto.idGatewayTransaction);
    } else if (dto.idGatewayTransaction === null) {
      data.idGatewayTransaction = null;
    }

    if (dto.idPaymentMethods !== undefined) data.idPaymentMethods = dto.idPaymentMethods;
    if (dto.totalAmountPaid !== undefined) data.totalAmountPaid = dto.totalAmountPaid !== null ? String(dto.totalAmountPaid) : null;
    if (dto.clubAmount !== undefined) data.clubAmount = dto.clubAmount !== null ? String(dto.clubAmount) : null;
    if (dto.commissionAmount !== undefined) data.commissionAmount = dto.commissionAmount !== null ? String(dto.commissionAmount) : null;

    const updated = await this.prisma.payment.update({
      where: { id },
      data,
    });
    return sanitize(updated);
  }

    async settle(id: number, action: 'confirm' | 'reject', user: { id: number; role: string }) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Pago no encontrado');
    await this.assertClubAccess(payment.idClub, user);

    const method = payment.idPaymentMethods
      ? await this.prisma.payment_Methods.findUnique({ where: { id: payment.idPaymentMethods } })
      : null;
    if (!method || codeFromMethodName(method.method) !== 'efectivo') {
      throw new BadRequestException('Solo se pueden resolver desde acá los pagos en efectivo');
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.payment.updateMany({
        where: { id, paymentStatus: 'Pendiente' as any },
        data:
          action === 'confirm'
            ? { paymentStatus: 'Exitoso' as any, paymentDate: now, idGatewayTransaction: `EFE-${now.getTime()}-${id}` }
            : { paymentStatus: 'Rechazado' as any },
      });
      if (updated.count !== 1) throw new BadRequestException('Este pago ya fue resuelto');

      if (action === 'confirm') {
        await tx.user_Subscriptions.update({
          where: { id: payment.idUserSubscription },
          data: { lastPaymentDate: now, monthlyAmountPaid: payment.totalAmountPaid.toString() },
        });
      }
    });

    const refreshed = await this.prisma.payment.findUnique({ where: { id } });
    return sanitize(refreshed);
  }
  
  async remove(id: number) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Pago no encontrado');
    await this.prisma.payment.delete({ where: { id } });
    return { message: 'Pago eliminado correctamente' };
  }
}