import {
  Body, Controller, Get, Post, Put, Delete, Patch,
  Param, ParseIntPipe, UseGuards, Request,
  UsePipes, ValidationPipe, ForbiddenException, Query,
  UseInterceptors, UploadedFiles, BadRequestException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { CreateForbiddenWordDto } from './dto/create-forbidden-word.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AdminAuditService } from '../admin-audit/admin-audit.service';

const MAX_MEDIA_FILES = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

@Controller('reviews')
@UseGuards(JwtAuthGuard)
export class ReviewsController {
  constructor(
    private readonly reviewsService: ReviewsService,
    private readonly audit: AdminAuditService,
  ) {}

  @UseGuards(RolesGuard)
  @Roles('customer')
  @Post()
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async create(@Body() dto: CreateReviewDto, @Request() req) {
    return this.reviewsService.create(dto, req.user.id);
  }

  @UseGuards(RolesGuard)
  @Roles('customer')
  @Get('eligibility/:idSubscriptionTypes')
  async checkEligibility(
    @Param('idSubscriptionTypes', ParseIntPipe) idSubscriptionTypes: number,
    @Request() req,
  ) {
    return this.reviewsService.checkEligibility(req.user.id, idSubscriptionTypes);
  }

  @UseGuards(RolesGuard)
  @Roles('customer')
  @Post(':id/media')
  @UseInterceptors(FilesInterceptor('files', MAX_MEDIA_FILES, {
    storage: memoryStorage(),
    limits: { fileSize: MAX_VIDEO_BYTES },
    fileFilter: (req, file, callback) => {
      if (!file.mimetype.match(/^(image\/(jpg|jpeg|png|gif|webp)|video\/(mp4|quicktime|webm))$/)) {
        callback(new BadRequestException('Formato de archivo no permitido'), false);
      } else {
        callback(null, true);
      }
    },
  }))
  async addMedia(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() files: Express.Multer.File[],
    @Request() req,
  ) {
    if (!files || files.length === 0) throw new BadRequestException('No se recibió ningún archivo');
    for (const file of files) {
      if (file.mimetype.startsWith('image/') && file.size > MAX_IMAGE_BYTES) {
        throw new BadRequestException('Las imágenes no pueden superar los 5MB');
      }
    }
    return this.reviewsService.addMedia(id, files, req.user.id);
  }

  @UseGuards(RolesGuard)
  @Roles('customer')
  @Delete(':id/media/:mediaId')
  async removeMedia(
    @Param('id', ParseIntPipe) id: number,
    @Param('mediaId', ParseIntPipe) mediaId: number,
    @Request() req,
  ) {
    return this.reviewsService.removeMedia(id, mediaId, req.user.id);
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @Get()
  async findAll() {
    return this.reviewsService.findAll();
  }

  @Get('by-user/:idUser')
  async findByUser(@Param('idUser', ParseIntPipe) idUser: number, @Request() req) {
    if (req.user.role !== 'admin' && (req.user.role !== 'customer' || req.user.id !== idUser)) {
      throw new ForbiddenException('No autorizado para ver estas reseñas');
    }
    return this.reviewsService.findByUser(idUser);
  }

  @Public()
  @Get('by-subscription-type/:id')
  async findBySubscriptionType(
    @Param('id', ParseIntPipe) id: number,
    @Request() req,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.reviewsService.findBySubscriptionType(
      id,
      req.user,
      limit ? Number(limit) : 10,
      offset ? Number(offset) : 0,
    );
  }

  @Public()
  @Get('summary/by-club/:idClub')
  async getSummaryByClub(@Param('idClub', ParseIntPipe) idClub: number, @Request() req) {
    return this.reviewsService.getSummaryByClub(idClub, req.user);
  }

  @Public()
  @Get('summary/by-subscription-type/:id')
  async getSummaryBySubscriptionType(@Param('id', ParseIntPipe) id: number, @Request() req) {
    return this.reviewsService.getSummaryBySubscriptionType(id, req.user);
  }

  @UseGuards(RolesGuard)
  @Roles('entrepreneur', 'admin')
  @Get('by-club/:idClub')
  async findByClub(@Param('idClub', ParseIntPipe) idClub: number, @Query('includeHidden') includeHidden: string | undefined, @Request() req) {
    await this.reviewsService.assertClubAccess(idClub, req.user);
    return this.reviewsService.findByClub(idClub, includeHidden === 'true');
  }

  @UseGuards(RolesGuard)
  @Roles('entrepreneur', 'admin')
  @Get('hidden-by-club/:idClub')
  async findHiddenByClub(@Param('idClub', ParseIntPipe) idClub: number, @Request() req) {
    await this.reviewsService.assertClubAccess(idClub, req.user);
    return this.reviewsService.findHiddenByClub(idClub);
  }

  @UseGuards(RolesGuard)
  @Roles('entrepreneur', 'admin')
  @Get('forbidden-words/by-club/:idClub')
  async findForbiddenWords(@Param('idClub', ParseIntPipe) idClub: number, @Request() req) {
    await this.reviewsService.assertClubAccess(idClub, req.user);
    return this.reviewsService.findForbiddenWordsByClub(idClub);
  }

  @UseGuards(RolesGuard)
  @Roles('entrepreneur', 'admin')
  @Post('forbidden-words')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async createForbiddenWord(@Body() dto: CreateForbiddenWordDto, @Request() req) {
    await this.reviewsService.assertClubAccess(dto.idClub, req.user);
    return this.reviewsService.createForbiddenWord(dto);
  }

  @UseGuards(RolesGuard)
  @Roles('entrepreneur', 'admin')
  @Patch('forbidden-words/:id/toggle')
  async toggleForbiddenWord(@Param('id', ParseIntPipe) id: number, @Body() body: { active: boolean }, @Request() req) {
    return this.reviewsService.toggleForbiddenWord(id, body.active, req.user);
  }

  @UseGuards(RolesGuard)
  @Roles('entrepreneur', 'admin')
  @Delete('forbidden-words/:id')
  async removeForbiddenWord(@Param('id', ParseIntPipe) id: number, @Request() req) {
    return this.reviewsService.removeForbiddenWord(id, req.user);
  }

  @Public()
  @Get('public/by-club/:idClub')
  async findPublicByClub(
    @Param('idClub', ParseIntPipe) idClub: number,
    @Request() req,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('rating') rating?: string,
  ) {
    const parsedRating = rating ? Number(rating) : undefined;
    const validRating =
      parsedRating !== undefined && Number.isInteger(parsedRating) && parsedRating >= 1 && parsedRating <= 5
        ? parsedRating
        : undefined;
    return this.reviewsService.findPublicByClub(
      idClub,
      req.user,
      limit ? Number(limit) : 10,
      offset ? Number(offset) : 0,
      validRating,
    );
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number, @Request() req) {
    return this.reviewsService.findOneForRequester(id, req.user);
  }

  @Put(':id')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateReviewDto, @Request() req) {
    return this.reviewsService.updateForRequester(id, dto, req.user);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const review = await this.reviewsService.findOne(id);
    const isOwner = req.user.role === 'customer' && req.user.id === review.idUser;
    if (!isOwner && req.user.role !== 'admin') {
      throw new ForbiddenException('No autorizado para eliminar esta reseña');
    }
    const result = await this.reviewsService.remove(id);
    if (req.user.role === 'admin' && !isOwner) {
      await this.audit.record({
        idAdmin: req.user.id,
        action: 'review.delete',
        entityType: 'Reseña',
        entityId: id,
        detail: `Reseña #${id} del club #${review.idClub} eliminada (${review.rating} estrellas)`,
      });
    }
    return result;
  }
}