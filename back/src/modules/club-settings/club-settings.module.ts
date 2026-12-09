import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ClubSettingsController } from './club-settings.controller';
import { ClubSettingsService } from './club-settings.service';

@Module({
  imports: [PrismaModule],
  controllers: [ClubSettingsController],
  providers: [ClubSettingsService],
})
export class ClubSettingsModule {}