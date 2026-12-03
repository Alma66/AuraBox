import { Module } from '@nestjs/common';
import { BoxContentHistoryService } from './box-content-history.service';
import { BoxContentHistoryController } from './box-content-history.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { FavoritesModule } from '../favorites/favorites.module';

@Module({
  imports: [PrismaModule, CloudinaryModule, FavoritesModule],
  controllers: [BoxContentHistoryController],
  providers: [BoxContentHistoryService],
})
export class BoxContentHistoryModule {}