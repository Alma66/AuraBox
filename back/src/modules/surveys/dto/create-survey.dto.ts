import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateSurveyDto {
  @IsInt()
  @Min(1)
  idShipment: number;

  @IsInt()
  @Min(1)
  @Max(5)
  overallRating: number;

  @IsInt()
  @Min(1)
  @Max(5)
  productsRating: number;

  @IsInt()
  @Min(1)
  @Max(5)
  packagingRating: number;

  @IsBoolean()
  onTime: boolean;

  @IsBoolean()
  wouldRecommend: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}