import { Body, Controller, Get, Param, ParseIntPipe, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SurveysService } from './surveys.service';
import { CreateSurveyDto } from './dto/create-survey.dto';

@Controller('surveys')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SurveysController {
  constructor(private readonly surveysService: SurveysService) {}

  @Get('pending')
  @Roles('customer')
  async pending(@Request() req) {
    return this.surveysService.pending(req.user.id);
  }

  @Get('shipment/:idShipment')
  @Roles('customer')
  async getForShipment(@Param('idShipment', ParseIntPipe) idShipment: number, @Request() req) {
    return this.surveysService.getForShipment(req.user.id, idShipment);
  }

  @Post()
  @Roles('customer')
  async create(@Body() dto: CreateSurveyDto, @Request() req) {
    return this.surveysService.create(req.user.id, dto);
  }

  @Get('club/:idClub/summary')
  @Roles('entrepreneur', 'admin')
  async summary(@Param('idClub', ParseIntPipe) idClub: number, @Request() req) {
    return this.surveysService.summaryForClub(idClub, req.user);
  }
}