import {
  Body, Controller, Get, Post, Put, Patch, Delete,
  Param, ParseIntPipe, Request, UseGuards, UsePipes, ValidationPipe,
} from '@nestjs/common';
import { PlatformRulesService } from './platform-rules.service';
import { CreatePlatformRuleDto } from './dto/create-platform-rule.dto';
import { UpdatePlatformRuleDto } from './dto/update-platform-rule.dto';
import { SetRuleActiveDto } from './dto/set-rule-active.dto';
import { AcceptRulesDto } from './dto/accept-rules.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AdminAuditService } from '../admin-audit/admin-audit.service';

@Controller('platform-rules')
@UseGuards(JwtAuthGuard, RolesGuard)
@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
export class PlatformRulesController {
  constructor(
    private readonly svc: PlatformRulesService,
    private readonly audit: AdminAuditService,
  ) {}

  @Public()
  @Get('active')
  async findActive() {
    return this.svc.findActive();
  }

  @Public()
  @Get('required/:audience')
  async findRequiredForSignup(@Param('audience') audience: string) {
    return this.svc.findRequiredForSignup(audience);
  }

  @Roles('customer', 'entrepreneur')
  @Get('pending')
  async findPending(@Request() req) {
    return this.svc.findPendingForAccount(req.user.role, req.user.id);
  }

  @Roles('customer', 'entrepreneur')
  @Post('accept')
  async accept(@Body() dto: AcceptRulesDto, @Request() req) {
    return this.svc.acceptRules(req.user.role, req.user.id, dto.ruleIds);
  }

  @Roles('admin')
  @Post()
  async create(@Body() dto: CreatePlatformRuleDto, @Request() req) {
    const created = await this.svc.create(dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'rule.create',
      entityType: 'Regla',
      entityId: created?.id ?? null,
      detail: `Regla "${created?.title ?? dto.title}" versión ${created?.version ?? dto.version ?? '-'} creada`,
    });
    return created;
  }

  @Roles('admin')
  @Get()
  async findAll() {
    return this.svc.findAll();
  }

  @Roles('admin')
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.svc.findOne(id);
  }

  @Roles('admin')
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePlatformRuleDto,
    @Request() req,
  ) {
    const updated = await this.svc.update(id, dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'rule.update',
      entityType: 'Regla',
      entityId: id,
      detail: `Regla "${updated?.title ?? `#${id}`}" versión ${updated?.version ?? '-'} editada`,
    });
    return updated;
  }

  @Roles('admin')
  @Patch(':id/active')
  async setActive(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetRuleActiveDto,
    @Request() req,
  ) {
    const result = await this.svc.setActive(id, dto.active);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'rule.publish',
      entityType: 'Regla',
      entityId: id,
      detail: `Regla "${result?.title ?? `#${id}`}" versión ${result?.version ?? '-'} ${dto.active ? 'publicada' : 'despublicada'}`,
    });
    return result;
  }

  @Roles('admin')
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const existing = await this.svc.findOne(id);
    const result = await this.svc.remove(id);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'rule.delete',
      entityType: 'Regla',
      entityId: id,
      detail: `Regla "${existing?.title ?? `#${id}`}" versión ${existing?.version ?? '-'} eliminada`,
    });
    return result;
  }
}