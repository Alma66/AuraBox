import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const CLUB_STATUS_LABELS: Record<string, string> = {
  PENDIENTE_APROBACION: 'Pendiente de aprobación',
  APROBADO: 'Aprobado',
  SUSPENDIDO: 'Suspendido',
  INACTIVO: 'Inactivo',
};

const SUBSCRIPTION_LABELS: Record<string, string> = {
  Activa: 'activas',
  Pendiente_Pago: 'con pago pendiente',
  Pausada: 'pausadas',
  Cancelada: 'canceladas',
  Finalizada: 'finalizadas',
};

export interface ClubSnapshot {
  clubId: number | null;
  text: string;
  pending: string[];
}

const toNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

@Injectable()
export class ClubSnapshotService {
  private readonly logger = new Logger(ClubSnapshotService.name);

  constructor(private readonly prisma: PrismaService) {}

  async forEntrepreneur(entrepreneurId: number): Promise<ClubSnapshot | null> {
    try {
      const link = await this.prisma.entrepreneur_Club.findFirst({
        where: { idEntrepreneurs: entrepreneurId },
        orderBy: { associationDate: 'asc' },
      });
      if (!link) {
        return {
          clubId: null,
          text: 'Todavía no tiene un club creado o asociado a su cuenta.',
          pending: ['Crear o asociar un club a la cuenta'],
        };
      }

      const clubId = link.idClub;

      const club = await this.prisma.club.findUnique({
        where: { id: clubId },
        select: {
          name: true,
          clubStatus: true,
          slogan: true,
          history: true,
          shortDescription: true,
          logoUrl: true,
          averageRating: true,
          totalReviews: true,
          bankCbu: true,
          bankAlias: true,
          bankHolder: true,
        },
      });
      if (!club) return null;

      const plans = await this.prisma.subscription_Types.findMany({
        where: { idClub: clubId },
        select: { id: true, active: true },
      });
      const planIds = plans.map((plan) => plan.id);

      const [
        subscriptionGroups,
        pendingShipments,
        activeCouriers,
        inventoryItems,
        supplierCount,
        openSupplyOrders,
        financialCount,
        activePromotions,
        openConversations,
        unreadConversations,
        paymentMethodCount,
        activeImages,
        licenses,
        legalContent,
        socialCount,
      ] = await Promise.all([
        planIds.length > 0
          ? this.prisma.user_Subscriptions.groupBy({
              by: ['subscriptionStatus'],
              where: { idSubscriptionTypes: { in: planIds } },
              _count: { _all: true },
            })
          : Promise.resolve([] as any[]),
        this.prisma.shipments.count({ where: { idClub: clubId, shipmentStatus: 'Pendiente' } }),
        this.prisma.club_Courier.count({ where: { idClub: clubId, active: true } }),
        this.prisma.product_Inventory.findMany({
          where: { idClub: clubId, active: true },
          select: { currentStock: true, minStock: true },
        }),
        this.prisma.supplier.count({ where: { idClub: clubId, active: true } }),
        this.prisma.supply_Order.count({ where: { idClub: clubId, status: { in: ['Pendiente', 'En_Camino'] } } }),
        this.prisma.financial_Entry.count({ where: { idClub: clubId } }),
        this.prisma.promotion.count({ where: { idClub: clubId, active: true } }),
        this.prisma.support_Conversation.count({ where: { idClub: clubId, status: 'Abierta' } }),
        this.prisma.support_Conversation.count({
          where: { idClub: clubId, status: 'Abierta', hasUnreadForEntrepreneur: true },
        }),
        this.prisma.club_Payment_Method.count({ where: { idClub: clubId } }),
        this.prisma.image_Club.count({ where: { idClub: clubId, isActive: true } }),
        this.prisma.entrepreneur_Licenses.findMany({
          where: { idEntrepreneurs: entrepreneurId },
          select: { verificationStatus: true, expirationDate: true },
        }),
        this.prisma.club_Legal_Content.findUnique({ where: { idClub: clubId }, select: { id: true } }),
        this.prisma.club_Social_Networks.count({ where: { idClub: clubId } }),
      ]);

      const subscriptionCounts: Record<string, number> = {};
      for (const group of subscriptionGroups as any[]) {
        subscriptionCounts[group.subscriptionStatus] = toNumber(group._count?._all);
      }
      const totalSubscriptions = Object.values(subscriptionCounts).reduce((sum, value) => sum + value, 0);

      const lowStock = inventoryItems.filter(
        (item) => toNumber(item.minStock) > 0 && toNumber(item.currentStock) <= toNumber(item.minStock),
      ).length;

      const now = new Date();
      const licenseApproved = licenses.filter((license) => license.verificationStatus === 'APROBADO').length;
      const licenseReview = licenses.filter((license) => license.verificationStatus === 'PENDIENTE').length;
      const licenseRejected = licenses.filter((license) => license.verificationStatus === 'RECHAZADO').length;
      const licenseExpired = licenses.filter(
        (license) => license.expirationDate && new Date(license.expirationDate) < now,
      ).length;

      const activePlans = plans.filter((plan) => plan.active).length;
      const hasBankData = Boolean(club.bankCbu && club.bankAlias && club.bankHolder);

      const pending: string[] = [];
      if (club.clubStatus !== 'APROBADO') {
        pending.push('El club todavía no está aprobado (Configuración, pestaña Cumplimiento)');
      }
      if (licenses.length === 0) {
        pending.push('No hay documentación subida (Configuración, pestaña Cumplimiento)');
      }
      if (licenseRejected > 0) pending.push('Hay documentación rechazada que hay que volver a subir');
      if (licenseExpired > 0) pending.push('Hay documentación vencida que hay que actualizar');
      if (paymentMethodCount === 0) pending.push('No hay medios de pago aceptados (Configuración, pestaña Cobros)');
      if (!hasBankData) pending.push('Faltan los datos para transferencias: titular, CBU y alias (Configuración, pestaña Cobros)');
      if (activePlans === 0) pending.push('No hay planes activos (Planes y cajas)');
      if (activeCouriers === 0) pending.push('No hay empresas de envío ni riders configurados (Envíos, botón Riders y empresas)');
      if (!club.history) pending.push('Falta contar la historia del club (Mi club, pestaña Historia)');
      if (!club.slogan) pending.push('Falta el eslogan del club (Mi club, pestaña Perfil)');
      if (activeImages === 0) pending.push('No hay imágenes activas del club (Mi club, pestaña Multimedia)');
      if (socialCount === 0) pending.push('No hay redes sociales cargadas (Mi club, pestaña Perfil)');
      if (!legalContent) pending.push('Faltan los textos legales del club (Configuración, pestaña Legal)');
      if (pendingShipments > 0) pending.push(`Hay ${pendingShipments} envío(s) sin asignar (Envíos, pestaña Por asignar)`);
      const pendingPayments = subscriptionCounts['Pendiente_Pago'] ?? 0;
      if (pendingPayments > 0) pending.push(`Hay ${pendingPayments} suscripción(es) con pago pendiente (Clientes)`);
      if (unreadConversations > 0) pending.push(`Hay ${unreadConversations} consulta(s) sin leer (Comunidad, Atención post-venta)`);
      if (lowStock > 0) pending.push(`Hay ${lowStock} insumo(s) con stock bajo o en el mínimo (Inventario)`);

      const lines: string[] = [];
      lines.push(`Estado del club: ${CLUB_STATUS_LABELS[club.clubStatus] ?? club.clubStatus}`);
      lines.push(
        `Documentación: ${licenses.length} subida(s), ${licenseApproved} aprobada(s), ${licenseReview} en revisión, ${licenseRejected} rechazada(s), ${licenseExpired} vencida(s)`,
      );
      lines.push(`Planes: ${plans.length} en total, ${activePlans} activo(s)`);
      const subscriptionDetail = Object.keys(subscriptionCounts)
        .map((key) => `${subscriptionCounts[key]} ${SUBSCRIPTION_LABELS[key] ?? key}`)
        .join(', ');
      lines.push(
        `Suscripciones: ${totalSubscriptions} en total${subscriptionDetail ? ` (${subscriptionDetail})` : ''}`,
      );
      lines.push(`Envíos sin asignar: ${pendingShipments}`);
      lines.push(`Métodos de envío activos (empresas o riders): ${activeCouriers}`);
      lines.push(`Medios de pago aceptados: ${paymentMethodCount}. Datos de transferencia completos: ${hasBankData ? 'sí' : 'no'}`);
      lines.push(
        `Inventario: ${inventoryItems.length} insumo(s), ${lowStock} con stock bajo, ${supplierCount} proveedor(es), ${openSupplyOrders} pedido(s) abierto(s)`,
      );
      lines.push(`Movimientos de finanzas cargados: ${financialCount}`);
      lines.push(`Promociones activas: ${activePromotions}`);
      lines.push(`Consultas abiertas: ${openConversations} (${unreadConversations} sin leer)`);
      lines.push(
        `Reputación: ${club.totalReviews} reseña(s)${club.averageRating !== null ? `, promedio ${toNumber(club.averageRating).toFixed(1)}` : ''}`,
      );
      lines.push(
        `Perfil del club: logo ${club.logoUrl ? 'cargado' : 'faltante'}, eslogan ${club.slogan ? 'sí' : 'no'}, historia ${club.history ? 'sí' : 'no'}, imágenes activas ${activeImages}, redes ${socialCount}`,
      );

      return { clubId, text: lines.join('\n'), pending };
    } catch (error) {
      this.logger.error(`No se pudo armar el contexto del club: ${(error as Error).message}`);
      return null;
    }
  }
}