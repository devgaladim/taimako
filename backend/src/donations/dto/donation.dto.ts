import { IsBoolean, IsIn, IsInt, IsOptional, IsPhoneNumber, IsString, Length, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { TIP_PERCENTS } from '../tip';

export class CreateDonationDto {
  @IsString()
  campaignShortId: string;

  @Type(() => Number) @IsInt() @Min(100, { message: 'Montant minimum 100 FCFA' })
  amount: number;

  @IsOptional() @Type(() => Number) @IsIn(TIP_PERCENTS, { message: 'Soutien Taimako : 2, 3, 5, 10 ou 30 %' })
  tipPercent?: number;                      // si absent : 3 %

  @IsPhoneNumber('NE', { message: 'Numéro de téléphone invalide (format Niger attendu)' })
  donorPhone: string;

  @IsOptional() @IsString() @Length(0, 150)
  donorName?: string;

  @IsOptional() @IsBoolean()
  isAnonymous?: boolean;

  @IsOptional() @IsString() @Length(0, 280)
  message?: string;

  @IsString()
  providerCode: string;
}
