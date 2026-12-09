import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ClubTeamController } from './club-team.controller';
import { ClubTeamService } from './club-team.service';

@Module({
  imports: [PrismaModule],
  controllers: [ClubTeamController],
  providers: [ClubTeamService],
})
export class ClubTeamModule {}