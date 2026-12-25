import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class RequestPayoutDto {
  @Type(() => Number) @IsInt() @Min(500)
  amount: number;

  @IsString()
  providerCode: string;

  @IsString()
  destinationPhone: string;

  @IsOptional() @IsString() @Length(0, 150)
  destinationName?: string;
}
