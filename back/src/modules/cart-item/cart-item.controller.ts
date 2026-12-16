import {
  Body, Controller, Delete, Get, Param, ParseIntPipe,
  Post, Query, UseGuards, Request, UsePipes, ValidationPipe,
} from '@nestjs/common';
import { CartItemService } from './cart-item.service';
import { CreateCartItemDto } from './dto/create-cart-item.dto';
import { CheckoutCartDto } from './dto/checkout-cart.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Throttle } from '@nestjs/throttler';

@Controller('cart-items')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('customer')
export class CartItemController {
  constructor(private readonly cartItemService: CartItemService) {}

  @Post()
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async addToCart(@Body() dto: CreateCartItemDto, @Request() req) {
    return this.cartItemService.addToCart(req.user.id, dto);
  }

  @Get()
  async findMine(@Request() req) {
    return this.cartItemService.findByUserEnriched(req.user.id);
  }

  @Get('payment-options')
  async paymentOptions(@Request() req) {
    return this.cartItemService.getPaymentOptions(req.user.id);
  }

  @Post('checkout')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async checkout(@Body() dto: CheckoutCartDto, @Request() req) {
    return this.cartItemService.checkout(req.user.id, dto);
  }

  @Get('promotions')
  async promotions(@Request() req, @Query('coupon') coupon?: string) {
    return this.cartItemService.getPromotions(req.user.id, coupon);
  }

  @Get('shipping-options')
  async shippingOptions(@Request() req) {
    return this.cartItemService.getShippingOptions(req.user.id);
  }

  @Delete(':idSubscriptionTypes')
  async remove(@Param('idSubscriptionTypes', ParseIntPipe) idSubscriptionTypes: number, @Request() req) {
    return this.cartItemService.remove(req.user.id, idSubscriptionTypes);
  }

  @Delete()
  async clear(@Request() req) {
    return this.cartItemService.clear(req.user.id);
  }
}