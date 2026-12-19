import {
  Body, Controller, Get, Param, ParseIntPipe, Patch,
  Query, Request, UseGuards, UsePipes, ValidationPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminAuditService } from '../admin-audit/admin-audit.service';
import { AdminPanelService } from './admin-panel.service';
import { ChangeClubStatusDto } from './dto/change-club-status.dto';
import { SetActiveDto } from './dto/set-active.dto';
import { SetReviewVisibilityDto } from './dto/set-review-visibility.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminPanelController {
  constructor(
    private readonly service: AdminPanelService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get('stats')
  async getStats() {
    return this.service.getStats();
  }

  @Get('clubs')
  async findClubs(@Query('status') status?: string) {
    return this.service.findClubs(status);
  }

  @Get('clubs/:id/status-history')
  async findClubStatusHistory(@Param('id', ParseIntPipe) id: number) {
    return this.service.findClubStatusHistory(id);
  }

  @Patch('clubs/:id/status')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async changeClubStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeClubStatusDto,
    @Request() req: any,
  ) {
    const result = await this.service.changeClubStatus(id, req.user.id, dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'club.status',
      entityType: 'Club',
      entityId: id,
      detail: `Estado del club #${id} cambiado a ${dto.status}${dto.reason?.trim() ? `. Motivo: ${dto.reason.trim()}` : ''}`,
    });
    return result;
  }

  @Get('accounts')
  async findAccounts(
    @Query('type') type: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('offset') offset?: string,
  ) {
    return this.service.findAccounts(type, search, status, Math.max(0, Number(offset) || 0));
  }

  @Patch('accounts/:type/:id/active')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async setAccountActive(
    @Param('type') type: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetActiveDto,
    @Request() req: any,
  ) {
    const result = await this.service.setAccountActive(type, id, dto.active);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'account.active',
      entityType: type === 'customer' ? 'Cliente' : 'Emprendedor',
      entityId: id,
      detail: `Cuenta de ${type === 'customer' ? 'cliente' : 'emprendedor'} #${id} ${dto.active ? 'activada' : 'desactivada'}`,
    });
    return result;
  }

  @Get('payments')
  async findPayments(
    @Request() req: any,
    @Query('clubId') clubId?: string,
    @Query('month') month?: string,
    @Query('full') full?: string,
    @Query('offset') offset?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    const isExport = full === '1';
    const result = await this.service.findPayments(clubId, month, isExport, Math.max(0, Number(offset) || 0), categoryId);
    if (isExport) {
      await this.audit.record({
        idAdmin: req.user.id,
        action: 'payments.export',
        entityType: 'Pagos',
        detail: `Exportación de ${result.payments.length} pagos${clubId ? ` del club #${clubId}` : ''}${month ? ` del mes ${month}` : ''}`,
      });
    }
    return result;
  }

  @Get('reviews')
  async findReviews(
    @Query('filter') filter?: string,
    @Query('search') search?: string,
    @Query('offset') offset?: string,
    @Query('rating') rating?: string,
    @Query('clubId') clubId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('media') media?: string,
  ) {
    return this.service.findReviews(filter, search, Math.max(0, Number(offset) || 0), { rating, clubId, categoryId, from, to, media });
  }

  @Patch('reviews/:id/visibility')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async setReviewVisibility(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetReviewVisibilityDto,
    @Request() req: any,
  ) {
    const result = await this.service.setReviewVisibility(id, dto);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'review.visibility',
      entityType: 'Reseña',
      entityId: id,
      detail: dto.isHidden
        ? `Reseña #${id} ocultada. Motivo: ${dto.reason?.trim() ?? ''}`
        : `Reseña #${id} vuelta a mostrar`,
    });
    return result;
  }
}