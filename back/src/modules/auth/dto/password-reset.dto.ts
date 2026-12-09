import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ForgotPasswordDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'El email no es válido' })
  @MaxLength(120, { message: 'El email no es válido' })
  email!: string;
}

export class ResetPasswordDto {
  @IsString({ message: 'El enlace es inválido o ya venció. Pedí uno nuevo.' })
  @Matches(/^[a-f0-9]{64}$/, { message: 'El enlace es inválido o ya venció. Pedí uno nuevo.' })
  token!: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(72, { message: 'La contraseña no puede superar los 72 caracteres' })
  @Matches(/[A-Z]/, { message: 'La contraseña debe incluir una mayúscula' })
  @Matches(/[a-z]/, { message: 'La contraseña debe incluir una minúscula' })
  @Matches(/\d/, { message: 'La contraseña debe incluir un número' })
  password!: string;
}