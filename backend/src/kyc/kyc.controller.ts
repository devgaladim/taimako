import {
  Body, Controller, Get, Post, UploadedFiles, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SubmitKycDto } from './dto/kyc.dto';
import { KycService, KYC_THRESHOLD_XOF } from './kyc.service';

@Controller('kyc')
@UseGuards(JwtAuthGuard)
export class KycController {
  constructor(private readonly kyc: KycService) {}

  @Get('status')
  async status(@CurrentUser() user: any) {
    const [status, cumulative] = await Promise.all([
      this.kyc.getStatus(user.id),
      this.kyc.cumulativePayouts(user.id),
    ]);
    return { status, cumulative, threshold: KYC_THRESHOLD_XOF };
  }

  @Get('me')
  mine(@CurrentUser() user: any) {
    return this.kyc.mine(user.id);
  }

  @Post('submit')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'idFront', maxCount: 1 },
        { name: 'idBack',  maxCount: 1 },
        { name: 'selfie',  maxCount: 1 },
      ],
      { limits: { fileSize: 8 * 1024 * 1024 } },   // 8 Mo max par fichier
    ),
  )
  submit(
    @CurrentUser() user: any,
    @Body() dto: SubmitKycDto,
    @UploadedFiles() files: {
      idFront?: Express.Multer.File[];
      idBack?: Express.Multer.File[];
      selfie?: Express.Multer.File[];
    },
  ) {
    return this.kyc.submit(user.id, dto, files);
  }
}
