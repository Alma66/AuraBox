import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class SetAdminPasswordDto {
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  @MaxLength(72)
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'La contraseña debe incluir una mayúscula, una minúscula y un número',
  })
  password!: string;
}