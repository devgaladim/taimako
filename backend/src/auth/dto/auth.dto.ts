import { IsPhoneNumber, IsString, MinLength, IsOptional } from 'class-validator';

export class RegisterDto {
  @IsPhoneNumber('NE', { message: 'Numéro de téléphone invalide (format Niger attendu)' })
  phone: string;

  @IsString()
  @MinLength(6, { message: 'Le mot de passe doit contenir au moins 6 caractères' })
  password: string;

  @IsOptional()
  @IsString()
  fullName?: string;
}

export class LoginDto {
  @IsPhoneNumber('NE')
  phone: string;

  @IsString()
  password: string;
}

export class RefreshDto {
  @IsString()
  refreshToken: string;
}
