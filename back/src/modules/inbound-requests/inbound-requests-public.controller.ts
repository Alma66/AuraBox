import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Request, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { InboundRequestsService } from './inbound-requests.service';
import { AdminAuditService } from '../admin-audit/admin-audit.service';
import { ListInboundRequestsDto, ReplyInboundRequestDto, UpdateInboundStatusDto } from './dto/inbound-request.dto';

@Controller('inbound-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class InboundRequestsController {
  constructor(
    private readonly service: InboundRequestsService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get()
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async findAll(@Query() query: ListInboundRequestsDto) {
    return this.service.findAll(query.type, query.status);
  }

  @Patch(':id/status')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInboundStatusDto,
    @Request() req,
  ) {
    const result = await this.service.updateStatus(id, dto.status);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'inbox.status',
      entityType: 'Bandeja',
      entityId: id,
      detail: `Solicitud #${id} pasó a ${dto.status.replace('_', ' ')}`,
    });
    return result;
  }

  @Post(':id/reply')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async reply(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplyInboundRequestDto,
    @Request() req,
  ) {
    const result = await this.service.reply(id, dto.subject, dto.message);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'inbox.reply',
      entityType: 'Bandeja',
      entityId: id,
      detail: `Respuesta por email a la solicitud #${id}`,
    });
    return result;
  }
}