import { Controller, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdminAuditService } from '../admin-audit/admin-audit.service';
import { BillingService } from './billing.service';

@Controller('admin/billing')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class BillingController {
  constructor(
    private readonly billing: BillingService,
    private readonly audit: AdminAuditService,
  ) {}

  @Post('run-renewals')
  async runRenewals(@Request() req: any) {
    const result = await this.billing.run();
    const omittedIds = result.omitted.slice(0, 5).map((item) => `#${item.idSubscription}`).join(', ');
    const omittedNote = result.omitted.length > 0 ? `. Omitidas: ${omittedIds}${result.omitted.length > 5 ? ' y otras' : ''}` : '';
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'billing.run',
      entityType: 'Cobros',
      detail: `Ejecución manual de cobros. Renovados: ${result.renewed}, programados: ${result.scheduled}, omitidos: ${result.skipped}${omittedNote}`,
    });
    return result;
  }
}