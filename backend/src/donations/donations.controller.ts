import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { DonationsService } from './donations.service';
import { CreateDonationDto } from './dto/donation.dto';

@Controller('donations')
export class DonationsController {
  constructor(private readonly donations: DonationsService) {}

  /**
   * Création d'un don — accessible sans auth (les donateurs anonymes existent).
   * Si un token JWT valide est envoyé, on rattache le don au compte.
   */
  @Post()
  create(@Body() dto: CreateDonationDto, @Req() req: any) {
    return this.donations.create(dto, req.user?.id);
  }

  @Get('campaign/:shortId')
  listPublic(@Param('shortId') shortId: string) {
    return this.donations.publicList(shortId);
  }
}
