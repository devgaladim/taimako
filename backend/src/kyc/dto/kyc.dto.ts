import { IsEnum, IsString, MaxLength } from 'class-validator';
import { IDType } from '@prisma/client';

export class SubmitKycDto {
  @IsEnum(IDType)
  idType: IDType;

  @IsString()
  @MaxLength(50)
  idNumber: string;
}
