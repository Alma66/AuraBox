import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateCategoryAdminDto,
  CreateLicenseTypeAdminDto,
  CreatePaymentMethodAdminDto,
  UpdateCategoryAdminDto,
  UpdateLicenseTypeAdminDto,
  UpdatePaymentMethodAdminDto,
} from './dto/admin-catalogs.dto';

@Injectable()
export class AdminCatalogsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertCategoryNameFree(name: string, excludeId?: number) {
    const duplicate = await this.prisma.categories.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('Ya existe una categoría con ese nombre');
  }

  private async assertLicenseTypeNameFree(name: string, excludeId?: number) {
    const duplicate = await this.prisma.license_Types.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('Ya existe un tipo de matrícula con ese nombre');
  }

  private async assertPaymentMethodNameFree(method: string, excludeId?: number) {
    const duplicate = await this.prisma.payment_Methods.findFirst({
      where: { method: { equals: method, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('Ya existe un medio de pago con ese nombre');
  }

  async listCategories() {
    const [categories, clubs, preferences, links] = await Promise.all([
      this.prisma.categories.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.club_Categories.groupBy({ by: ['idCategories'], _count: { _all: true } }),
      this.prisma.user_Category_Preference.groupBy({ by: ['idCategory'], _count: { _all: true } }),
      this.prisma.category_License_Type.findMany({ select: { idCategories: true, idLicenseTypes: true } }),
    ]);
    const clubsBy = new Map<number, number>(clubs.map((row) => [row.idCategories, row._count._all]));
    const prefsBy = new Map<number, number>(preferences.map((row) => [row.idCategory, row._count._all]));
    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      description: category.description,
      clubsCount: clubsBy.get(category.id) ?? 0,
      preferencesCount: prefsBy.get(category.id) ?? 0,
      licenseTypeIds: links.filter((link) => link.idCategories === category.id).map((link) => link.idLicenseTypes),
    }));
  }

  async createCategory(dto: CreateCategoryAdminDto) {
    await this.assertCategoryNameFree(dto.name);
    return this.prisma.categories.create({ data: { name: dto.name, description: dto.description } });
  }

  async updateCategory(id: number, dto: UpdateCategoryAdminDto) {
    const existing = await this.prisma.categories.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Categoría no encontrada');
    if (dto.name && dto.name.toLowerCase() !== existing.name.toLowerCase()) {
      await this.assertCategoryNameFree(dto.name, id);
    }
    return this.prisma.categories.update({
      where: { id },
      data: { name: dto.name ?? existing.name, description: dto.description ?? existing.description },
    });
  }

  async setCategoryLicenseTypes(id: number, licenseTypeIds: number[]) {
    const existing = await this.prisma.categories.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Categoría no encontrada');
    const found = await this.prisma.license_Types.count({ where: { id: { in: licenseTypeIds } } });
    if (found !== licenseTypeIds.length) throw new BadRequestException('Alguno de los tipos de matrícula no existe');

    await this.prisma.$transaction([
      this.prisma.category_License_Type.deleteMany({ where: { idCategories: id } }),
      this.prisma.category_License_Type.createMany({
        data: licenseTypeIds.map((idLicenseTypes) => ({ idCategories: id, idLicenseTypes })),
      }),
    ]);
    return { id, name: existing.name, licenseTypeIds };
  }

  async removeCategory(id: number) {
    const existing = await this.prisma.categories.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Categoría no encontrada');
    const clubs = await this.prisma.club_Categories.count({ where: { idCategories: id } });
    if (clubs > 0) {
      throw new BadRequestException(
        `No se puede eliminar: ${clubs} club${clubs === 1 ? '' : 'es'} la usa${clubs === 1 ? '' : 'n'} actualmente`,
      );
    }
    await this.prisma.$transaction([
      this.prisma.category_License_Type.deleteMany({ where: { idCategories: id } }),
      this.prisma.user_Category_Preference.deleteMany({ where: { idCategory: id } }),
      this.prisma.categories.delete({ where: { id } }),
    ]);
    return { id, name: existing.name };
  }

  async listLicenseTypes() {
    const [types, licenses, links] = await Promise.all([
      this.prisma.license_Types.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.entrepreneur_Licenses.groupBy({ by: ['idLicenseTypes'], _count: { _all: true } }),
      this.prisma.category_License_Type.groupBy({ by: ['idLicenseTypes'], _count: { _all: true } }),
    ]);
    const licensesBy = new Map<number, number>(licenses.map((row) => [row.idLicenseTypes, row._count._all]));
    const linksBy = new Map<number, number>(links.map((row) => [row.idLicenseTypes, row._count._all]));
    return types.map((type) => ({
      id: type.id,
      name: type.name,
      description: type.description,
      licensesCount: licensesBy.get(type.id) ?? 0,
      categoriesCount: linksBy.get(type.id) ?? 0,
    }));
  }

  async createLicenseType(dto: CreateLicenseTypeAdminDto) {
    await this.assertLicenseTypeNameFree(dto.name);
    return this.prisma.license_Types.create({ data: { name: dto.name, description: dto.description || null } });
  }

  async updateLicenseType(id: number, dto: UpdateLicenseTypeAdminDto) {
    const existing = await this.prisma.license_Types.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Tipo de matrícula no encontrado');
    if (dto.name && dto.name.toLowerCase() !== existing.name.toLowerCase()) {
      await this.assertLicenseTypeNameFree(dto.name, id);
    }
    return this.prisma.license_Types.update({
      where: { id },
      data: {
        name: dto.name ?? existing.name,
        description: dto.description === undefined ? existing.description : dto.description || null,
      },
    });
  }

  async removeLicenseType(id: number) {
    const existing = await this.prisma.license_Types.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Tipo de matrícula no encontrado');
    const [licenses, links] = await Promise.all([
      this.prisma.entrepreneur_Licenses.count({ where: { idLicenseTypes: id } }),
      this.prisma.category_License_Type.count({ where: { idLicenseTypes: id } }),
    ]);
    if (licenses > 0) {
      throw new BadRequestException(
        `No se puede eliminar: hay ${licenses} matrícula${licenses === 1 ? '' : 's'} cargada${licenses === 1 ? '' : 's'} con este tipo`,
      );
    }
    if (links > 0) {
      throw new BadRequestException(
        `No se puede eliminar: lo exigen ${links} categoría${links === 1 ? '' : 's'}. Quitalo primero de esas categorías`,
      );
    }
    await this.prisma.license_Types.delete({ where: { id } });
    return { id, name: existing.name };
  }

  async listPaymentMethods() {
    const [methods, clubs, payments, subscriptions] = await Promise.all([
      this.prisma.payment_Methods.findMany({ orderBy: { method: 'asc' } }),
      this.prisma.club_Payment_Method.groupBy({ by: ['idPaymentMethod'], _count: { _all: true } }),
      this.prisma.payment.groupBy({ by: ['idPaymentMethods'], _count: { _all: true } }),
      this.prisma.user_Subscriptions.groupBy({ by: ['idPaymentMethods'], _count: { _all: true } }),
    ]);
    const clubsBy = new Map<number, number>(clubs.map((row) => [row.idPaymentMethod, row._count._all]));
    const paymentsBy = new Map<number, number>(
      payments.filter((row) => row.idPaymentMethods !== null).map((row) => [row.idPaymentMethods as number, row._count._all]),
    );
    const subsBy = new Map<number, number>(
      subscriptions.filter((row) => row.idPaymentMethods !== null).map((row) => [row.idPaymentMethods as number, row._count._all]),
    );
    return methods.map((method) => ({
      id: method.id,
      method: method.method,
      active: method.active,
      clubsCount: clubsBy.get(method.id) ?? 0,
      paymentsCount: (paymentsBy.get(method.id) ?? 0) + (subsBy.get(method.id) ?? 0),
    }));
  }

  async createPaymentMethod(dto: CreatePaymentMethodAdminDto) {
    await this.assertPaymentMethodNameFree(dto.method);
    return this.prisma.payment_Methods.create({ data: { method: dto.method, active: dto.active ?? true } });
  }

  async updatePaymentMethod(id: number, dto: UpdatePaymentMethodAdminDto) {
    const existing = await this.prisma.payment_Methods.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Medio de pago no encontrado');
    if (dto.method && dto.method.toLowerCase() !== existing.method.toLowerCase()) {
      await this.assertPaymentMethodNameFree(dto.method, id);
    }
    return this.prisma.payment_Methods.update({
      where: { id },
      data: { method: dto.method ?? existing.method, active: dto.active ?? existing.active },
    });
  }

  async removePaymentMethod(id: number) {
    const existing = await this.prisma.payment_Methods.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Medio de pago no encontrado');
    const [clubs, payments, subscriptions] = await Promise.all([
      this.prisma.club_Payment_Method.count({ where: { idPaymentMethod: id } }),
      this.prisma.payment.count({ where: { idPaymentMethods: id } }),
      this.prisma.user_Subscriptions.count({ where: { idPaymentMethods: id } }),
    ]);
    if (clubs + payments + subscriptions > 0) {
      throw new BadRequestException('No se puede eliminar: tiene clubes, pagos o suscripciones asociados. Desactivalo en su lugar');
    }
    await this.prisma.payment_Methods.delete({ where: { id } });
    return { id, method: existing.method };
  }
}