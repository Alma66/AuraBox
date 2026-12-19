import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminAuditService } from './admin-audit.service';

@Controller('admin/audit-log')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminAuditController {
  constructor(private readonly service: AdminAuditService) {}

  @Get('mine')
  async mine(@Request() req: any) {
    return this.service.listMine(req.user.id);
  }

  @Get()
  async list(
    @Query('action') action?: string,
    @Query('page') page?: string,
    @Query('adminId') adminId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.list(action, page, adminId, from, to);
  }
}