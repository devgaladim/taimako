import { IsInt, IsOptional, IsPositive, IsString, Length, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCampaignDto {
  @IsString() @Length(3, 200)
  title: string;

  @IsString() @Length(20, 5000)
  description: string;

  @Type(() => Number) @IsInt() @Min(1000)
  goalAmount: number;

  @IsString() @Length(2, 150)
  beneficiaryName: string;

  @IsOptional() @IsString()
  beneficiaryPhone?: string;

  @IsOptional() @Type(() => Number) @IsInt() @IsPositive()
  categoryId?: number;
}

export class CreateUpdateDto {
  @IsString() @Length(3, 200)
  title: string;

  @IsString() @Length(3, 3000)
  body: string;
}
