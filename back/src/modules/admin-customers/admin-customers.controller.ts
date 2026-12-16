import { Controller, Get, Param, ParseIntPipe, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminAuditService } from '../admin-audit/admin-audit.service';
import { AdminCustomersService } from './admin-customers.service';

@Controller('admin/customers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminCustomersController {
  constructor(
    private readonly service: AdminCustomersService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get(':id')
  async getDetail(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const detail = await this.service.getDetail(id);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'account.view',
      entityType: 'Cliente',
      entityId: id,
      detail: `Consulta de la ficha del cliente #${id}`,
    });
    return detail;
  }

  @Get(':id/:section')
  async getSection(
    @Param('id', ParseIntPipe) id: number,
    @Param('section') section: string,
    @Query('offset') offset?: string,
  ) {
    return this.service.getSection(id, section, Math.max(0, Number(offset) || 0));
  }
}