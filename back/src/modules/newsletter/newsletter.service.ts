import { Injectable, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { MailerService } from '../mailer/mailer.service';
import { CreateNewsletterDto } from './dto/create-newsletter.dto';

type RequestUser = { id: number; role: string };

const DAILY_EMAIL_LIMIT = Number(process.env.MAIL_DAILY_LIMIT) || 450;

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildNewsletterHtml(clubName: string, content: string) {
  const body = escapeHtml(content).replace(/\r?\n/g, '<br>');
  const club = escapeHtml(clubName);
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1f2937">
<h2 style="font-size:18px;margin:0 0 16px">${club}</h2>
<p style="font-size:15px;line-height:1.6;margin:0 0 24px">${body}</p>
<hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 12px">
<p style="font-size:12px;color:#6b7280;margin:0">Recibís este correo porque estás suscripto a ${club} en AuraBox. Podés dejar de recibir novedades desde tu perfil, en la sección de preferencias.</p>
</div>`;
}

function sanitize(item: any) {
  if (!item) return item;
  for (const k of ['createdAt', 'completedAt']) {
    if (item[k] instanceof Date) item[k] = item[k].toISOString();
  }
  return item;
}

@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {}

  private async assertClubAccess(idClub: number, user: RequestUser) {
    if (user.role === 'admin') return;
    const assoc = await this.prisma.entrepreneur_Club.findFirst({
      where: { idClub, idEntrepreneurs: user.id },
    });
    if (!assoc) throw new ForbiddenException('No tenés acceso a este club');
  }

  private async getSentTodayCount(): Promise<number> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const sends = await this.prisma.newsletter_Send.findMany({
      where: { createdAt: { gte: startOfDay } },
      select: { sentCount: true },
    });
    return sends.reduce((acc, s) => acc + s.sentCount, 0);
  }

  async findSubscriberEmails(idClub: number) {
    const subTypes = await this.prisma.subscription_Types.findMany({
      where: { idClub },
      select: { id: true },
    });
    const subTypeIds = subTypes.map((s) => s.id);
    if (subTypeIds.length === 0) return [];

    const activeSubs = await this.prisma.user_Subscriptions.findMany({
      where: { idSubscriptionTypes: { in: subTypeIds }, subscriptionStatus: 'Activa' },
      select: { idUser: true },
    });
    const userIds = Array.from(new Set(activeSubs.map((s) => s.idUser)));
    if (userIds.length === 0) return [];

    return this.prisma.user.findMany({
      where: { id: { in: userIds }, acceptsNewsletter: true },
      select: { email: true },
    });
  }

  async send(dto: CreateNewsletterDto, user: RequestUser) {
    await this.assertClubAccess(dto.idClub, user);

    const subscribers = await this.findSubscriberEmails(dto.idClub);
    if (subscribers.length === 0) {
      throw new BadRequestException('Este club no tiene suscriptores activos con newsletter habilitado');
    }

    const alreadySentToday = await this.getSentTodayCount();
    const remainingQuota = DAILY_EMAIL_LIMIT - alreadySentToday;
    if (remainingQuota <= 0) {
      throw new BadRequestException(
        `Se alcanzó el límite diario de envíos de email (${DAILY_EMAIL_LIMIT}). Probá de nuevo mañana.`,
      );
    }

    const club = await this.prisma.club.findUnique({ where: { id: dto.idClub }, select: { name: true } });
    if (!club) throw new BadRequestException('Club no encontrado');
    const html = buildNewsletterHtml(club.name, dto.content.trim());

    const recipients = subscribers.slice(0, remainingQuota);
    const truncated = subscribers.length > recipients.length;

    const record = await this.prisma.newsletter_Send.create({
      data: {
        idClub: dto.idClub,
        idEntrepreneur: user.id,
        subject: dto.subject.trim(),
        content: dto.content.trim(),
        recipientCount: recipients.length,
        status: 'Enviando',
      },
    });

    let sentCount = 0;
    let failedCount = 0;
    for (const recipient of recipients) {
      const ok = await this.mailer.sendRaw(recipient.email, dto.subject.trim(), html);
      if (ok) sentCount += 1;
      else failedCount += 1;
    }

    const updated = await this.prisma.newsletter_Send.update({
      where: { id: record.id },
      data: {
        sentCount,
        failedCount,
        status: failedCount === 0 ? 'Completado' : 'Con_Errores',
        completedAt: new Date(),
      },
    });

    return {
      ...sanitize(updated),
      truncatedByDailyLimit: truncated,
      totalEligibleSubscribers: subscribers.length,
    };
  }

  async findHistoryByClub(idClub: number, user: RequestUser) {
    await this.assertClubAccess(idClub, user);
    const history = await this.prisma.newsletter_Send.findMany({
      where: { idClub },
      orderBy: { createdAt: 'desc' },
    });
    return history.map(sanitize);
  }
}