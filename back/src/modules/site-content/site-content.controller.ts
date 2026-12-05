import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { imageUploadOptions } from '../../common/utils/image-upload';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SetSiteTextDto } from './dto/set-site-text.dto';
import { SiteContentService } from './site-content.service';
import { AdminAuditService } from '../admin-audit/admin-audit.service';

@Controller('admin/site-content')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class SiteContentController {
  constructor(
    private readonly service: SiteContentService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get()
  async list() {
    return this.service.listForAdmin();
  }

  @Put(':key/text')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async setText(@Param('key') key: string, @Body() dto: SetSiteTextDto, @Request() req) {
    const result = await this.service.setText(key, dto.value, req.user.id);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'content.text',
      entityType: 'Contenido',
      detail: `Texto "${key}" actualizado`,
    });
    return result;
  }

  @Post(':key/image')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseInterceptors(FileInterceptor('image', imageUploadOptions))
  async setImage(@Param('key') key: string, @UploadedFile() file: Express.Multer.File, @Request() req) {
    const result = await this.service.setImage(key, file, req.user.id);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'content.image',
      entityType: 'Contenido',
      detail: `Imagen "${key}" actualizada`,
    });
    return result;
  }

  @Delete(':key')
  async reset(@Param('key') key: string, @Request() req) {
    const result = await this.service.reset(key);
    await this.audit.record({
      idAdmin: req.user.id,
      action: 'content.reset',
      entityType: 'Contenido',
      detail: `"${key}" restaurado al diseño por defecto`,
    });
    return result;
  }
}