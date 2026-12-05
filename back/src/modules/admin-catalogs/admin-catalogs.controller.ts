import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Request,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminAuditService } from '../admin-audit/admin-audit.service';
import { AdminCatalogsService } from './admin-catalogs.service';
import {
  CreateCategoryAdminDto,
  CreateLicenseTypeAdminDto,
  CreatePaymentMethodAdminDto,
  SetCategoryLicenseTypesDto,
  UpdateCategoryAdminDto,
  UpdateLicenseTypeAdminDto,
  UpdatePaymentMethodAdminDto,
} from './dto/admin-catalogs.dto';

@Controller('admin/catalogs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
export class AdminCatalogsController {
  constructor(
    private readonly service: AdminCatalogsService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get('categories')
  async listCategories() {
    return this.service.listCategories();
  }

  @Post('categories')
  async createCategory(@Body() dto: CreateCategoryAdminDto, @Request() req) {
    const created = await this.service.createCategory(dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.create',
      entityType: 'Categoría',
      entityId: created.id,
      detail: `Categoría "${created.name}" creada`,
    });
    return created;
  }

  @Patch('categories/:id')
  async updateCategory(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCategoryAdminDto, @Request() req) {
    const updated = await this.service.updateCategory(id, dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.update',
      entityType: 'Categoría',
      entityId: id,
      detail: `Categoría "${updated.name}" editada`,
    });
    return updated;
  }

  @Put('categories/:id/license-types')
  async setCategoryLicenseTypes(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetCategoryLicenseTypesDto,
    @Request() req,
  ) {
    const result = await this.service.setCategoryLicenseTypes(id, dto.licenseTypeIds);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.update',
      entityType: 'Categoría',
      entityId: id,
      detail: `Matrículas exigidas a "${result.name}" actualizadas (${dto.licenseTypeIds.length})`,
    });
    return result;
  }

  @Delete('categories/:id')
  async removeCategory(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const removed = await this.service.removeCategory(id);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.delete',
      entityType: 'Categoría',
      entityId: id,
      detail: `Categoría "${removed.name}" eliminada`,
    });
    return { message: 'Categoría eliminada correctamente' };
  }

  @Get('license-types')
  async listLicenseTypes() {
    return this.service.listLicenseTypes();
  }

  @Post('license-types')
  async createLicenseType(@Body() dto: CreateLicenseTypeAdminDto, @Request() req) {
    const created = await this.service.createLicenseType(dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.create',
      entityType: 'Tipo de matrícula',
      entityId: created.id,
      detail: `Tipo de matrícula "${created.name}" creado`,
    });
    return created;
  }

  @Patch('license-types/:id')
  async updateLicenseType(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateLicenseTypeAdminDto, @Request() req) {
    const updated = await this.service.updateLicenseType(id, dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.update',
      entityType: 'Tipo de matrícula',
      entityId: id,
      detail: `Tipo de matrícula "${updated.name}" editado`,
    });
    return updated;
  }

  @Delete('license-types/:id')
  async removeLicenseType(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const removed = await this.service.removeLicenseType(id);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.delete',
      entityType: 'Tipo de matrícula',
      entityId: id,
      detail: `Tipo de matrícula "${removed.name}" eliminado`,
    });
    return { message: 'Tipo de matrícula eliminado correctamente' };
  }

  @Get('payment-methods')
  async listPaymentMethods() {
    return this.service.listPaymentMethods();
  }

  @Post('payment-methods')
  async createPaymentMethod(@Body() dto: CreatePaymentMethodAdminDto, @Request() req) {
    const created = await this.service.createPaymentMethod(dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.create',
      entityType: 'Medio de pago',
      entityId: created.id,
      detail: `Medio de pago "${created.method}" creado`,
    });
    return created;
  }

  @Patch('payment-methods/:id')
  async updatePaymentMethod(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePaymentMethodAdminDto, @Request() req) {
    const updated = await this.service.updatePaymentMethod(id, dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.update',
      entityType: 'Medio de pago',
      entityId: id,
      detail:
        dto.active !== undefined && dto.method === undefined
          ? `Medio de pago "${updated.method}" ${updated.active ? 'activado' : 'desactivado'}`
          : `Medio de pago "${updated.method}" editado`,
    });
    return updated;
  }

  @Delete('payment-methods/:id')
  async removePaymentMethod(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const removed = await this.service.removePaymentMethod(id);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'catalog.delete',
      entityType: 'Medio de pago',
      entityId: id,
      detail: `Medio de pago "${removed.method}" eliminado`,
    });
    return { message: 'Medio de pago eliminado correctamente' };
  }
}