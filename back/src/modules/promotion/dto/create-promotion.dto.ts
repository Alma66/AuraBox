import {
  IsInt, IsOptional, IsString, IsIn, IsBoolean, IsNotEmpty,
  IsDateString, IsNumber, Min, Max, MaxLength, Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

export const APPLICABLE_PROMOTION_TYPES = ['Descuento_Temporal', 'Envio_Gratis', 'Cupon_Proxima'] as const;

const toUpperTrim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? (value.trim() === '' ? undefined : value.trim().toUpperCase()) : value;

const toOptionalInt = ({ value }: { value: unknown }) =>
  value === undefined || value === null || value === '' ? undefined : parseInt(String(value), 10);

export class CreatePromotionDto {
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  idClub!: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la promoción es obligatorio' })
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsIn(APPLICABLE_PROMOTION_TYPES as unknown as string[], { message: 'Tipo de promoción no válido' })
  promotionType!: (typeof APPLICABLE_PROMOTION_TYPES)[number];

  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'El descuento debe ser de al menos 1%' })
  @Max(90, { message: 'El descuento no puede superar el 90%' })
  discountPercentage?: number;

  @IsOptional()
  @Transform(toOptionalInt)
  @IsInt()
  idSubscriptionTypes?: number;

  @IsOptional()
  @Transform(toUpperTrim)
  @IsString()
  @Matches(/^[A-Z0-9_-]{3,30}$/, {
    message: 'El código del cupón debe tener entre 3 y 30 letras, números, guiones o guiones bajos',
  })
  couponCode?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}