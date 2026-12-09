import { Controller, Delete, Get, Param, ParseIntPipe, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ClubTeamService } from './club-team.service';

@Controller('clubs/:id/team-users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('entrepreneur', 'admin')
export class ClubTeamController {
  constructor(private readonly service: ClubTeamService) {}

  @Get()
  async list(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.service.list(id, req.user);
  }

  @Delete(':userId')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Request() req: any,
  ) {
    return this.service.remove(id, userId, req.user);
  }
}