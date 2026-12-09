import { Body, Controller, Post, Request, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto } from '../users/dto/login.dto';
import { Public } from '../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { Roles } from './roles.decorator';
import {
  CompleteCustomerProfileDto,
  CreateClubDto,
  RegisterClubDto,
  RegisterCustomerDto,
  RegisterEntrepreneurDto,
} from './dto/register.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password-reset.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async login(@Body() dto: LoginDto) {
    return this.authService.loginWithCredentials(dto.email, dto.password);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post('forgot-password')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('reset-password')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.password);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post('register/customer')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async registerCustomer(@Body() dto: RegisterCustomerDto) {
    return this.authService.registerCustomer(dto);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post('register/entrepreneur')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async registerEntrepreneur(@Body() dto: RegisterEntrepreneurDto) {
    return this.authService.registerEntrepreneur(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register/entrepreneur/club')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async registerEntrepreneurClub(@Body() dto: RegisterClubDto) {
    return this.authService.registerEntrepreneurClub(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register/customer/complete-profile')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async completeCustomerProfile(@Body() dto: CompleteCustomerProfileDto) {
    return this.authService.completeCustomerProfile(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('entrepreneur')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('entrepreneur/club')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async createClubForSession(@Body() dto: CreateClubDto, @Request() req) {
    return this.authService.createClubForSession(req.user.id, dto);
  }
}