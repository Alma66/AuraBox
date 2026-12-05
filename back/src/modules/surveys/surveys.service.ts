import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSurveyDto } from './dto/create-survey.dto';

type RequestUser = { id: number; role: string };

const MAX_PENDING = 10;
const RECENT_COMMENTS = 10;

const round1 = (value: number) => Math.round(value * 10) / 10;

@Injectable()
export class SurveysService {
  constructor(private readonly prisma: PrismaService) {}

  private async loadDeliveredShipment(idUser: number, idShipment: number) {
    const shipment = await this.prisma.shipments.findUnique({ where: { id: idShipment } });
    if (!shipment || shipment.idUser !== idUser) throw new NotFoundException('Envío no encontrado');
    if (shipment.shipmentStatus !== 'Entregado') {
      throw new BadRequestException('Solo podés responder la encuesta de una caja ya entregada');
    }
    if (!shipment.idClub) throw new BadRequestException('El envío no tiene un club asociado');
    return { ...shipment, idClub: shipment.idClub };
  }

  async getForShipment(idUser: number, idShipment: number) {
    const shipment = await this.loadDeliveredShipment(idUser, idShipment);
    const [club, existing] = await Promise.all([
      this.prisma.club.findUnique({ where: { id: shipment.idClub }, select: { name: true } }),
      this.prisma.delivery_Survey.findUnique({ where: { idShipment }, select: { id: true } }),
    ]);
    return {
      shipmentId: shipment.id,
      clubId: shipment.idClub,
      clubName: club?.name ?? 'tu club',
      boxMonthYear: shipment.boxMonthYear,
      answered: !!existing,
    };
  }

  async pending(idUser: number) {
    const delivered = await this.prisma.shipments.findMany({
      where: { idUser, shipmentStatus: 'Entregado' as any, idClub: { not: null } },
      orderBy: { id: 'desc' },
      take: 50,
      select: { id: true, idClub: true, boxMonthYear: true },
    });
    if (delivered.length === 0) return [];

    const answered = await this.prisma.delivery_Survey.findMany({
      where: { idShipment: { in: delivered.map((item) => item.id) } },
      select: { idShipment: true },
    });
    const answeredIds = new Set(answered.map((item) => item.idShipment));
    const open = delivered.filter((item) => !answeredIds.has(item.id)).slice(0, MAX_PENDING);
    if (open.length === 0) return [];

    const clubs = await this.prisma.club.findMany({
      where: { id: { in: Array.from(new Set(open.map((item) => item.idClub as number))) } },
      select: { id: true, name: true },
    });
    const clubName = new Map(clubs.map((club) => [club.id, club.name] as [number, string]));

    return open.map((item) => ({
      shipmentId: item.id,
      clubId: item.idClub,
      clubName: clubName.get(item.idClub as number) ?? 'tu club',
      boxMonthYear: item.boxMonthYear,
    }));
  }

  async create(idUser: number, dto: CreateSurveyDto) {
    const shipment = await this.loadDeliveredShipment(idUser, dto.idShipment);
    const comment = dto.comment?.trim();

    try {
      const created = await this.prisma.delivery_Survey.create({
        data: {
          idShipment: shipment.id,
          idUser,
          idClub: shipment.idClub,
          overallRating: dto.overallRating,
          productsRating: dto.productsRating,
          packagingRating: dto.packagingRating,
          onTime: dto.onTime,
          wouldRecommend: dto.wouldRecommend,
          comment: comment ? comment : null,
        },
      });
      return { id: created.id };
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Ya respondiste la encuesta de esta caja');
      }
      throw error;
    }
  }

  private async assertClubAccess(idClub: number, user: RequestUser) {
    if (user.role === 'admin') return;
    const assoc = await this.prisma.entrepreneur_Club.findFirst({
      where: { idClub, idEntrepreneurs: user.id },
    });
    if (!assoc) throw new ForbiddenException('No tenés acceso a este club');
  }

  async summaryForClub(idClub: number, user: RequestUser) {
    await this.assertClubAccess(idClub, user);

    const [aggregate, onTimeCount, recommendCount, comments] = await Promise.all([
      this.prisma.delivery_Survey.aggregate({
        where: { idClub },
        _avg: { overallRating: true, productsRating: true, packagingRating: true },
        _count: { _all: true },
      }),
      this.prisma.delivery_Survey.count({ where: { idClub, onTime: true } }),
      this.prisma.delivery_Survey.count({ where: { idClub, wouldRecommend: true } }),
      this.prisma.delivery_Survey.findMany({
        where: { idClub, comment: { not: null } },
        orderBy: { createdAt: 'desc' },
        take: RECENT_COMMENTS,
        select: { id: true, overallRating: true, comment: true, createdAt: true },
      }),
    ]);

    const total = aggregate._count._all;
    const percent = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0);

    return {
      total,
      averages: {
        overall: round1(aggregate._avg.overallRating ?? 0),
        products: round1(aggregate._avg.productsRating ?? 0),
        packaging: round1(aggregate._avg.packagingRating ?? 0),
      },
      onTimePercent: percent(onTimeCount),
      recommendPercent: percent(recommendCount),
      recentComments: comments.map((item) => ({
        id: item.id,
        rating: item.overallRating,
        comment: item.comment,
        createdAt: item.createdAt.toISOString(),
      })),
    };
  }
}