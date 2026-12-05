import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AdminCatalogsController } from './admin-catalogs.controller';
import { AdminCatalogsService } from './admin-catalogs.service';

@Module({
  imports: [PrismaModule],
  controllers: [AdminCatalogsController],
  providers: [AdminCatalogsService],
})
export class AdminCatalogsModule {}