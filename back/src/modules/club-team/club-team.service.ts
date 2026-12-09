import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

type RequestUser = { id: number; role: string };

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'activo' | 'inactivo';
  assignedDate: string;
}

const RIDER_ROLE = 'delivery_rider';
const DEFAULT_ROLE = 'administrador_del_club';
const OPEN_SHIPMENT_STATUSES = ['Asignado', 'En_Camino'] as const;

@Injectable()
export class ClubTeamService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertAccess(clubId: number, user: RequestUser) {
    const club = await this.prisma.club.findUnique({ where: { id: clubId }, select: { id: true } });
    if (!club) throw new NotFoundException('Club no encontrado');
    if (user.role === 'admin') return;
    const link = await this.prisma.entrepreneur_Club.findFirst({
      where: { idClub: clubId, idEntrepreneurs: user.id },
    });
    if (!link) throw new ForbiddenException('No tenés acceso a este club');
  }

  private async buildTeam(clubId: number): Promise<TeamMember[]> {
    const links = await this.prisma.entrepreneur_Club.findMany({
      where: { idClub: clubId },
      orderBy: { associationDate: 'asc' },
    });
    const ids = Array.from(new Set(links.map((link) => link.idEntrepreneurs)));
    if (ids.length === 0) return [];

    const [people, assignments] = await Promise.all([
      this.prisma.entrepreneurs.findMany({
        where: { id: { in: ids } },
        select: { id: true, firstName: true, lastName: true, email: true, active: true },
      }),
      this.prisma.adminOrEntrepreneurRole.findMany({
        where: { assignedToType: 'Entrepreneur', assignedTo: { in: ids } },
        orderBy: { assignedAt: 'asc' },
      }),
    ]);
    const roles = await this.prisma.role.findMany({
      where: { id: { in: Array.from(new Set(assignments.map((item) => item.idRole))) } },
      select: { id: true, code: true },
    });
    const codeByRoleId = new Map(roles.map((role) => [role.id, role.code.toLowerCase()] as [number, string]));
    const personById = new Map(people.map((person) => [person.id, person]));

    const members: TeamMember[] = [];
    for (const link of links) {
      const person = personById.get(link.idEntrepreneurs);
      if (!person) continue;
      const codes = assignments
        .filter((item) => item.assignedTo === person.id)
        .map((item) => codeByRoleId.get(item.idRole))
        .filter((code): code is string => Boolean(code));
      const role = codes.find((code) => code !== RIDER_ROLE) ?? (codes.includes(RIDER_ROLE) ? RIDER_ROLE : DEFAULT_ROLE);
      members.push({
        id: String(person.id),
        name: `${person.firstName} ${person.lastName}`.trim(),
        email: person.email,
        role,
        status: person.active === false ? 'inactivo' : 'activo',
        assignedDate: link.associationDate.toISOString(),
      });
    }
    return members;
  }

  async list(clubId: number, user: RequestUser) {
    await this.assertAccess(clubId, user);
    return this.buildTeam(clubId);
  }

  async remove(clubId: number, targetId: number, user: RequestUser) {
    await this.assertAccess(clubId, user);
    if (user.role === 'entrepreneur' && user.id === targetId) {
      throw new BadRequestException('No podés eliminarte a vos mismo del equipo');
    }

    const team = await this.buildTeam(clubId);
    const target = team.find((member) => member.id === String(targetId));
    if (!target) throw new NotFoundException('Ese miembro no pertenece al club');

    const remainingStaff = team.filter((member) => member.id !== target.id && member.role !== RIDER_ROLE);
    if (target.role !== RIDER_ROLE && remainingStaff.length === 0) {
      throw new BadRequestException('El club necesita al menos un administrador');
    }

    const openShipments = await this.prisma.shipments.count({
      where: { idClub: clubId, idAssignedRider: targetId, shipmentStatus: { in: [...OPEN_SHIPMENT_STATUSES] } },
    });
    if (openShipments > 0) {
      throw new BadRequestException(
        `Tiene ${openShipments} envío${openShipments === 1 ? '' : 's'} en curso. Reasignalos antes de eliminarlo del equipo`,
      );
    }

    await this.prisma.entrepreneur_Club.deleteMany({ where: { idClub: clubId, idEntrepreneurs: targetId } });
    return { success: true };
  }
}