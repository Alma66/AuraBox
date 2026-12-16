import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { randomInt } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { CreateAutoReplyDto } from './dto/create-auto-reply.dto';
import { UpdateAutoReplyDto } from './dto/update-auto-reply.dto';
import { RequestVerificationDto } from './dto/request-verification.dto';
import { ConfirmVerificationDto } from './dto/confirm-verification.dto';
import { MailerService } from '../mailer/mailer.service';
import { NotificationsService } from '../notifications/notifications.service';

type RequestUser = { id: number; role: string };
type AttachmentData = { url: string; type: 'Imagen' | 'Video'; name?: string };

const CODE_COOLDOWN_MS = 60 * 1000;
const CODE_LIFETIME_MS = 10 * 60 * 1000;

function sanitize(item: any) {
  if (!item) return item;
  for (const k of ['createdAt', 'closedAt', 'lastMessageAt', 'expiresAt', 'viewedAt']) {
    if (item[k] instanceof Date) item[k] = item[k].toISOString();
  }
  return item;
}

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
    private readonly notifications: NotificationsService,
  ) {}

  private async assertClubAccess(idClub: number, user: RequestUser) {
    if (user.role === 'admin') return;
    const assoc = await this.prisma.entrepreneur_Club.findFirst({
      where: { idClub, idEntrepreneurs: user.id },
    });
    if (!assoc) throw new ForbiddenException('No tenés acceso a este club');
  }

  private async assertConversationAccess(conversation: { idClub: number; idUser: number }, user: RequestUser) {
    if (user.role === 'admin') return;
    if (user.role === 'customer') {
      if (conversation.idUser !== user.id) throw new ForbiddenException('No tenés acceso a esta conversación');
      return;
    }
    if (user.role === 'entrepreneur') {
      await this.assertClubAccess(conversation.idClub, user);
      return;
    }
    throw new ForbiddenException('No tenés acceso a esta conversación');
  }

  private assertEntrepreneur(user: RequestUser) {
    if (user.role !== 'entrepreneur') {
      throw new ForbiddenException('Solo el emprendedor del club puede realizar esta acción');
    }
  }

  async assertCanPost(idConversation: number, user: RequestUser) {
    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertConversationAccess(conversation, user);
    if (conversation.status === 'Cerrada') throw new BadRequestException('La conversación está cerrada');
    return conversation;
  }

  async createConversation(dto: CreateConversationDto, idUser: number) {
    const sub = await this.prisma.user_Subscriptions.findFirst({
      where: { idUser, idSubscriptionTypes: dto.idSubscriptionTypes },
    });
    if (!sub) throw new ForbiddenException('Solo podés contactar clubes a los que estás suscripto');

    const subType = await this.prisma.subscription_Types.findUnique({ where: { id: dto.idSubscriptionTypes } });
    if (!subType || subType.idClub !== dto.idClub) {
      throw new BadRequestException('La suscripción no pertenece a este club');
    }

    const conversation = await this.prisma.$transaction(async (tx) => {
      const created = await tx.support_Conversation.create({
        data: {
          idClub: dto.idClub,
          idUser,
          idSubscriptionTypes: dto.idSubscriptionTypes,
          subject: dto.subject.trim(),
          status: 'Abierta',
        },
      });
      await tx.support_Message.create({
        data: { idConversation: created.id, senderType: 'User', senderId: idUser, content: dto.content.trim() },
      });
      return created;
    });

    await this.handleAutoReply(conversation.id, dto.idClub, dto.content, true);

    return sanitize(conversation);
  }

  private async handleAutoReply(idConversation: number, idClub: number, content: string, isFirstMessage: boolean) {
    const rules = await this.prisma.auto_Reply_Rule.findMany({
      where: { idClub, active: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const lower = content.toLowerCase();
    const phraseMatch = rules.find(
      (r) => r.triggerType === 'Contiene_Frase' && !!r.triggerValue?.trim() && lower.includes(r.triggerValue.trim().toLowerCase()),
    );
    const firstMessageMatch = isFirstMessage ? rules.find((r) => r.triggerType === 'Primer_Mensaje') : undefined;
    const match = phraseMatch ?? firstMessageMatch;
    if (match) {
      await this.prisma.support_Message.create({
        data: { idConversation, senderType: 'System', senderId: 0, content: match.replyMessage, isAutoReply: true },
      });
      await this.prisma.support_Conversation.update({
        where: { id: idConversation },
        data: { lastMessageAt: new Date(), hasUnreadForUser: true },
      });
    }
  }

  async findByClub(idClub: number, user: RequestUser, status?: 'Abierta' | 'Cerrada') {
    await this.assertClubAccess(idClub, user);
    const conversations = await this.prisma.support_Conversation.findMany({
      where: { idClub, ...(status ? { status } : {}) },
      orderBy: { lastMessageAt: 'desc' },
    });

    const userIds = Array.from(new Set(conversations.map((c) => c.idUser)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, firstName: true, lastName: true },
    });

    return conversations.map((c) => {
      const customer = users.find((u) => u.id === c.idUser);
      return {
        ...sanitize(c),
        customerFirstName: customer?.firstName ?? null,
        customerLastName: customer?.lastName ?? null,
      };
    });
  }

  async findMine(user: RequestUser) {
    if (user.role !== 'customer') throw new ForbiddenException('Solo el cliente puede ver sus conversaciones');
    const conversations = await this.prisma.support_Conversation.findMany({
      where: { idUser: user.id },
      orderBy: { lastMessageAt: 'desc' },
    });
    if (conversations.length === 0) return [];

    const clubs = await this.prisma.club.findMany({
      where: { id: { in: Array.from(new Set(conversations.map((c) => c.idClub))) } },
      select: { id: true, name: true, logoUrl: true },
    });
    const plans = await this.prisma.subscription_Types.findMany({
      where: { id: { in: Array.from(new Set(conversations.map((c) => c.idSubscriptionTypes))) } },
      select: { id: true, name: true },
    });

    return conversations.map((c) => ({
      ...sanitize(c),
      clubName: clubs.find((club) => club.id === c.idClub)?.name ?? null,
      clubLogoUrl: clubs.find((club) => club.id === c.idClub)?.logoUrl ?? null,
      planName: plans.find((plan) => plan.id === c.idSubscriptionTypes)?.name ?? null,
    }));
  }

  async findOne(id: number, user: RequestUser) {
    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertConversationAccess(conversation, user);
    return sanitize(conversation);
  }

  async getMessages(idConversation: number, user: RequestUser) {
    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertConversationAccess(conversation, user);

    const messages = await this.prisma.support_Message.findMany({
      where: { idConversation },
      orderBy: { createdAt: 'asc' },
    });
    const attachments = await this.prisma.support_Message_Attachment.findMany({
      where: { idMessage: { in: messages.map((m) => m.id) } },
    });
    return messages.map((m) => ({
      ...sanitize(m),
      attachments: attachments.filter((a) => a.idMessage === m.id),
    }));
  }

  async sendEntrepreneurMessage(dto: CreateMessageDto, user: RequestUser, attachmentUrls: AttachmentData[] = []) {
    this.assertEntrepreneur(user);
    const conversation = await this.assertCanPost(dto.idConversation, user);

    const content = dto.content?.trim() || null;
    if (!content && attachmentUrls.length === 0) {
      throw new BadRequestException('El mensaje debe tener contenido o un archivo adjunto');
    }

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.support_Message.create({
        data: { idConversation: dto.idConversation, senderType: 'Entrepreneur', senderId: user.id, content },
      });
      if (attachmentUrls.length > 0) {
        await tx.support_Message_Attachment.createMany({
          data: attachmentUrls.map((att) => ({
            idMessage: created.id,
            fileUrl: att.url,
            fileType: att.type,
            fileName: att.name ?? null,
          })),
        });
      }
      await tx.support_Conversation.update({
        where: { id: dto.idConversation },
        data: { lastMessageAt: new Date(), hasUnreadForUser: true, hasUnreadForEntrepreneur: false },
      });
      return created;
    });

    const club = await this.prisma.club.findUnique({ where: { id: conversation.idClub }, select: { name: true } });
    void this.notifications.notify({
      idUser: conversation.idUser,
      type: 'support',
      title: 'Respuesta de tu club',
      message: `${club?.name ?? 'Tu club'} respondió tu consulta "${conversation.subject}".`,
      link: `/customer/messages?c=${conversation.id}`,
      dedupeKey: `support:${conversation.id}:${message.id}`,
    });

    return sanitize(message);
  }

  async sendUserMessage(dto: CreateMessageDto, user: RequestUser, attachmentUrls: AttachmentData[] = []) {
    if (user.role !== 'customer') throw new ForbiddenException('Solo el cliente puede enviar este mensaje');
    const conversation = await this.assertCanPost(dto.idConversation, user);

    const content = dto.content?.trim() || null;
    if (!content && attachmentUrls.length === 0) {
      throw new BadRequestException('El mensaje debe tener contenido o un archivo adjunto');
    }

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.support_Message.create({
        data: { idConversation: dto.idConversation, senderType: 'User', senderId: conversation.idUser, content },
      });
      if (attachmentUrls.length > 0) {
        await tx.support_Message_Attachment.createMany({
          data: attachmentUrls.map((att) => ({
            idMessage: created.id,
            fileUrl: att.url,
            fileType: att.type,
            fileName: att.name ?? null,
          })),
        });
      }
      await tx.support_Conversation.update({
        where: { id: dto.idConversation },
        data: { lastMessageAt: new Date(), hasUnreadForEntrepreneur: true },
      });
      return created;
    });

    await this.handleAutoReply(dto.idConversation, conversation.idClub, content ?? '', false);

    return sanitize(message);
  }

  async markRead(idConversation: number, user: RequestUser) {
    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertConversationAccess(conversation, user);
    if (user.role === 'admin') return sanitize(conversation);

    const data = user.role === 'customer' ? { hasUnreadForUser: false } : { hasUnreadForEntrepreneur: false };
    return sanitize(await this.prisma.support_Conversation.update({ where: { id: idConversation }, data }));
  }

  async closeConversation(idConversation: number, user: RequestUser) {
    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertClubAccess(conversation.idClub, user);

    return sanitize(
      await this.prisma.support_Conversation.update({
        where: { id: idConversation },
        data: { status: 'Cerrada', closedAt: new Date() },
      }),
    );
  }

  async reopenConversation(idConversation: number, user: RequestUser) {
    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertClubAccess(conversation.idClub, user);

    return sanitize(
      await this.prisma.support_Conversation.update({
        where: { id: idConversation },
        data: { status: 'Abierta', closedAt: null },
      }),
    );
  }

  async getBasicCustomerInfo(idConversation: number, user: RequestUser) {
    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertClubAccess(conversation.idClub, user);

    const subTypes = await this.prisma.subscription_Types.findMany({ where: { idClub: conversation.idClub } });
    const subTypeIds = subTypes.map((s) => s.id);

    const subscriptions = await this.prisma.user_Subscriptions.findMany({
      where: { idUser: conversation.idUser, idSubscriptionTypes: { in: subTypeIds } },
    });

    const enriched = await Promise.all(
      subscriptions.map(async (sub) => {
        const subType = subTypes.find((s) => s.id === sub.idSubscriptionTypes);
        const shipment = await this.prisma.shipments.findFirst({
          where: { idUserSubscriptions: sub.id },
          orderBy: { id: 'desc' },
        });
        let courierName: string | null = null;
        let riderName: string | null = null;
        if (shipment?.idCourier) {
          const courier = await this.prisma.courier.findUnique({ where: { id: shipment.idCourier } });
          courierName = courier?.name ?? null;
        }
        if (shipment?.idAssignedRider) {
          const rider = await this.prisma.entrepreneurs.findUnique({ where: { id: shipment.idAssignedRider } });
          riderName = rider ? `${rider.firstName} ${rider.lastName}` : null;
        }
        return {
          subscriptionName: subType?.name ?? 'Desconocida',
          startDate: sub.startDate.toISOString(),
          paymentMethodType: sub.idPaymentMethods ? 'Registrado' : 'No especificado',
          shipmentStatus: shipment?.shipmentStatus ?? 'Sin envíos registrados',
          courier: courierName,
          rider: riderName,
          province: shipment?.province ?? null,
          locality: shipment?.locality ?? null,
        };
      }),
    );

    return enriched;
  }

  async requestVerification(dto: RequestVerificationDto, user: RequestUser) {
    this.assertEntrepreneur(user);

    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: dto.idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertClubAccess(conversation.idClub, user);

    if (dto.channel !== 'Email') {
      throw new BadRequestException('Por ahora la verificación solo está disponible por email');
    }

    const customer = await this.prisma.user.findUnique({ where: { id: conversation.idUser } });
    if (!customer) throw new NotFoundException('Usuario no encontrado');
    if (!customer.email) throw new BadRequestException('El cliente no tiene un email registrado');

    const last = await this.prisma.sensitive_Data_Verification.findFirst({
      where: { idConversation: dto.idConversation },
      orderBy: { createdAt: 'desc' },
    });
    if (last && Date.now() - last.createdAt.getTime() < CODE_COOLDOWN_MS) {
      throw new BadRequestException('Esperá un minuto antes de pedir otro código');
    }

    const code = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + CODE_LIFETIME_MS);

    const [, verification] = await this.prisma.$transaction([
      this.prisma.sensitive_Data_Verification.updateMany({
        where: { idConversation: dto.idConversation, used: false },
        data: { used: true },
      }),
      this.prisma.sensitive_Data_Verification.create({
        data: { idConversation: dto.idConversation, code, channel: dto.channel, expiresAt, createdBy: user.id },
      }),
    ]);

    try {
      await this.mailer.sendVerificationCode(customer.email, code, expiresAt);
    } catch {
      await this.prisma.sensitive_Data_Verification.update({ where: { id: verification.id }, data: { used: true } });
      throw new BadRequestException('No se pudo enviar el código al email del cliente');
    }

    return { channel: dto.channel, expiresAt: expiresAt.toISOString(), sent: true };
  }

  async confirmVerification(dto: ConfirmVerificationDto, user: RequestUser) {
    this.assertEntrepreneur(user);

    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: dto.idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertClubAccess(conversation.idClub, user);

    const customer = await this.prisma.user.findUnique({ where: { id: conversation.idUser } });
    if (!customer) throw new NotFoundException('Usuario no encontrado');

    const verification = await this.prisma.sensitive_Data_Verification.findFirst({
      where: { idConversation: dto.idConversation, used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    const normalizedDni = String(dto.dni ?? '').replace(/\D/g, '');
    const valid =
      !!verification &&
      verification.code === String(dto.code) &&
      String(customer.documentNumber) === normalizedDni;
    if (!valid || !verification) {
      throw new BadRequestException('Los datos de verificación no son válidos o el código expiró');
    }

    await this.prisma.sensitive_Data_Verification.update({ where: { id: verification.id }, data: { used: true } });

    const subTypes = await this.prisma.subscription_Types.findMany({ where: { idClub: conversation.idClub } });
    const subTypeIds = subTypes.map((s) => s.id);
    const subscriptions = await this.prisma.user_Subscriptions.findMany({
      where: { idUser: conversation.idUser, idSubscriptionTypes: { in: subTypeIds } },
    });

    const lastShipments = await Promise.all(
      subscriptions.map((sub) =>
        this.prisma.shipments.findFirst({ where: { idUserSubscriptions: sub.id }, orderBy: { id: 'desc' } }),
      ),
    );

    const sensitiveData = {
      dni: customer.documentNumber,
      phoneNumber: customer.phoneNumber,
      streetAddress: customer.streetAddress,
      addressNumber: customer.addressNumber,
      floorNumber: customer.floorNumber,
      addressDetails: customer.addressDetails,
      postalCode: customer.postalCode,
      city: customer.city,
      trackingNumbers: lastShipments.map((s) => s?.trackingNumber ?? null),
    };

    await this.prisma.sensitive_Data_Access_Log.create({
      data: {
        idConversation: dto.idConversation,
        idEntrepreneur: user.id,
        fieldsViewed: Object.keys(sensitiveData).join(','),
      },
    });

    return sensitiveData;
  }

  async getAccessLogs(idConversation: number, user: RequestUser) {
    const conversation = await this.prisma.support_Conversation.findUnique({ where: { id: idConversation } });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.assertClubAccess(conversation.idClub, user);

    const logs = await this.prisma.sensitive_Data_Access_Log.findMany({
      where: { idConversation },
      orderBy: { viewedAt: 'desc' },
    });
    return logs.map(sanitize);
  }

  async createAutoReply(dto: CreateAutoReplyDto, user: RequestUser) {
    const club = await this.prisma.club.findUnique({ where: { id: dto.idClub } });
    if (!club) throw new NotFoundException('Club no encontrado');
    await this.assertClubAccess(dto.idClub, user);

    const name = dto.name.trim();
    const replyMessage = dto.replyMessage.trim();
    if (!name) throw new BadRequestException('El nombre de la regla es obligatorio');
    if (!replyMessage) throw new BadRequestException('El mensaje de respuesta es obligatorio');
    const triggerValue = dto.triggerType === 'Contiene_Frase' ? dto.triggerValue?.trim() ?? '' : '';
    if (dto.triggerType === 'Contiene_Frase' && !triggerValue) {
      throw new BadRequestException('Escribí la frase que tiene que detectar la regla');
    }

    return this.prisma.auto_Reply_Rule.create({
      data: {
        idClub: dto.idClub,
        name,
        triggerType: dto.triggerType,
        triggerValue: triggerValue || null,
        replyMessage,
        active: dto.active ?? true,
      },
    });
  }

  async findAutoRepliesByClub(idClub: number, user: RequestUser) {
    await this.assertClubAccess(idClub, user);
    return this.prisma.auto_Reply_Rule.findMany({ where: { idClub }, orderBy: { createdAt: 'desc' } });
  }

  async updateAutoReply(id: number, dto: UpdateAutoReplyDto, user: RequestUser) {
    const rule = await this.prisma.auto_Reply_Rule.findUnique({ where: { id } });
    if (!rule) throw new NotFoundException('Regla no encontrada');
    await this.assertClubAccess(rule.idClub, user);

    const data: Prisma.Auto_Reply_RuleUpdateInput = {};
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('El nombre de la regla es obligatorio');
      data.name = name;
    }
    if (dto.replyMessage !== undefined) {
      const replyMessage = dto.replyMessage.trim();
      if (!replyMessage) throw new BadRequestException('El mensaje de respuesta es obligatorio');
      data.replyMessage = replyMessage;
    }
    if (dto.active !== undefined) data.active = dto.active;

    const nextType = dto.triggerType ?? rule.triggerType;
    if (dto.triggerType !== undefined || dto.triggerValue !== undefined) {
      const nextValue = dto.triggerValue !== undefined ? dto.triggerValue.trim() : rule.triggerValue?.trim() ?? '';
      if (nextType === 'Contiene_Frase') {
        if (!nextValue) throw new BadRequestException('Escribí la frase que tiene que detectar la regla');
        data.triggerType = nextType;
        data.triggerValue = nextValue;
      } else {
        data.triggerType = nextType;
        data.triggerValue = null;
      }
    }

    return this.prisma.auto_Reply_Rule.update({ where: { id }, data });
  }

  async removeAutoReply(id: number, user: RequestUser) {
    const rule = await this.prisma.auto_Reply_Rule.findUnique({ where: { id } });
    if (!rule) throw new NotFoundException('Regla no encontrada');
    await this.assertClubAccess(rule.idClub, user);

    await this.prisma.auto_Reply_Rule.delete({ where: { id } });
    return { message: 'Regla eliminada correctamente' };
  }
}