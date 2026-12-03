import { Module } from '@nestjs/common';
import { FavoritesService } from './favorites.service';
import { FavoritesController } from './favorites.controller';
import { WishlistAlertsService } from './wishlist-alerts.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [FavoritesController],
  providers: [FavoritesService, WishlistAlertsService],
  exports: [WishlistAlertsService],
})
export class FavoritesModule {}