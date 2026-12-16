import { Transform } from 'class-transformer';
import { IsInt, IsString, IsOptional, IsBoolean, MaxLength, MinLength } from 'class-validator';

export class CreateForbiddenWordDto {
  @IsInt()
  idClub!: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2, { message: 'La palabra o frase debe tener al menos 2 caracteres' })
  @MaxLength(60, { message: 'La palabra o frase puede tener hasta 60 caracteres' })
  word!: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}