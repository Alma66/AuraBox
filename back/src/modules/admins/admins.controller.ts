import {
  Body, Controller, Get, Post, Put, Patch,
  Param, ParseIntPipe, UseGuards, UsePipes, ValidationPipe, Request,
} from '@nestjs/common';
import { AdminsService } from './admins.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { SetAdminActiveDto } from './dto/set-admin-active.dto';
import { SetAdminPasswordDto } from './dto/set-admin-password.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminAuditService } from '../admin-audit/admin-audit.service';

@Controller('admins')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
export class AdminsController {
  constructor(
    private readonly svc: AdminsService,
    private readonly audit: AdminAuditService,
  ) {}

  @Post()
  async create(@Body() dto: CreateAdminDto, @Request() req) {
    const created = await this.svc.create(dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'admin.create',
      entityType: 'Administrador',
      entityId: (created as any)?.id ?? null,
      detail: `Alta del administrador ${dto.email}`,
    });
    return created;
  }

  @Get()
  async findAll() {
    return this.svc.findAll();
  }

  @Get('by-email/:email')
  async findByEmail(@Param('email') email: string) {
    return this.svc.findByEmail(email);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.svc.findOne(id);
  }

  @Put(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateAdminDto, @Request() req) {
    const updated = await this.svc.update(id, dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'admin.update',
      entityType: 'Administrador',
      entityId: id,
      detail: `Datos del administrador #${id} actualizados`,
    });
    return updated;
  }

  @Patch(':id/active')
  async setActive(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetAdminActiveDto,
    @Request() req,
  ) {
    const result = await this.svc.setActive(id, dto.active, req.user.id);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'admin.active',
      entityType: 'Administrador',
      entityId: id,
      detail: `Administrador #${id} ${dto.active ? 'activado' : 'desactivado'}`,
    });
    return result;
  }

  @Patch(':id/password')
  async setPassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetAdminPasswordDto,
    @Request() req,
  ) {
    const result = await this.svc.setPassword(id, dto.password);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'admin.password',
      entityType: 'Administrador',
      entityId: id,
      detail: `Contraseña del administrador #${id} restablecida`,
    });
    return result;
  }
}