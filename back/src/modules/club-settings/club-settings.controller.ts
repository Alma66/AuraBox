import { Body, Controller, Get, Param, ParseIntPipe, Put, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ClubSettingsService } from './club-settings.service';

@Controller('clubs/:id/settings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('entrepreneur', 'admin')
export class ClubSettingsController {
  constructor(private readonly service: ClubSettingsService) {}

  @Get()
  async getAll(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.service.getAll(id, req.user);
  }

  @Put(':section')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Param('section') section: string,
    @Body() body: Record<string, unknown>,
    @Request() req: any,
  ) {
    return this.service.update(id, section, body, req.user);
  }
}