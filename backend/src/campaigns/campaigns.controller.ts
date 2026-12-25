import {
  Body, Controller, DefaultValuePipe, Get, Header, Param, ParseIntPipe, Post,
  Query, Res, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import * as QRCode from 'qrcode';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto, CreateUpdateDto } from './dto/campaign.dto';

@Controller('campaigns')
export class CampaignsController {
  constructor(
    private readonly campaigns: CampaignsService,
    private readonly config: ConfigService,
  ) {}

  // ------- Lecture publique -------

  @Get()
  list(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('pageSize', new DefaultValuePipe(20), ParseIntPipe) pageSize: number,
  ) {
    return this.campaigns.listActive({ page, pageSize: Math.min(pageSize, 50) });
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: any) {
    return this.campaigns.listMine(user.id);
  }

  @Get(':shortId')
  get(@Param('shortId') shortId: string) {
    return this.campaigns.getByShortId(shortId);
  }

  @Get(':shortId/balance')
  @UseGuards(JwtAuthGuard)
  async balance(@Param('shortId') shortId: string, @CurrentUser() user: any) {
    const c = await this.campaigns.assertOwner(shortId, user.id);
    return { availableBalance: await this.campaigns.availableBalance(c.id) };
  }

  // ------- QR code PNG -------

  @Get(':shortId/qr.png')
  @Header('Content-Type', 'image/png')
  @Header('Cache-Control', 'public, max-age=86400')
  async qr(@Param('shortId') shortId: string, @Res() res: Response) {
    const url = `${this.config.get<string>('webBaseUrl')}/c/${shortId}`;
    const png = await QRCode.toBuffer(url, {
      errorCorrectionLevel: 'H',           // résiste à 30% d'erreurs (impressions médiocres)
      margin: 2,
      width: 512,
      color: { dark: '#059669', light: '#ffffff' },
    });
    res.send(png);
  }

  // ------- Écriture (owner) -------

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('cover', { limits: { fileSize: 8 * 1024 * 1024 } }))
  create(
    @CurrentUser() user: any,
    @Body() dto: CreateCampaignDto,
    @UploadedFile() cover?: Express.Multer.File,
  ) {
    return this.campaigns.create(user.id, dto, cover);
  }

  // ------- Actualités -------

  @Get(':shortId/updates')
  listUpdates(@Param('shortId') shortId: string) {
    return this.campaigns.listUpdates(shortId);
  }

  @Post(':shortId/updates')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: 8 * 1024 * 1024 } }))
  postUpdate(
    @CurrentUser() user: any,
    @Param('shortId') shortId: string,
    @Body() dto: CreateUpdateDto,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    return this.campaigns.postUpdate(user.id, shortId, dto, image);
  }
}
