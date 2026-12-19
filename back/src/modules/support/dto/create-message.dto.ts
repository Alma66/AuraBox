import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateMessageDto {
  @Type(() => Number)
  @IsInt()
  idConversation!: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  content?: string;
}