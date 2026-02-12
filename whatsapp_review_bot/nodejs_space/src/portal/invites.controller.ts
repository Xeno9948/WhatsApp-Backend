import { Controller, Post, Get, Body, Param, UseGuards, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { InvitesService } from './invites.service';
import type { SendInviteDto, BulkInviteDto } from './invites.service';
import { ApiKeyGuard } from '../common/guards/api-key.guard';

@ApiTags('Portal API - Invites')
@Controller('api/invites')
@UseGuards(ApiKeyGuard)
@ApiBearerAuth()
export class InvitesController {
  constructor(private invitesService: InvitesService) {}

  @Post('send')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send single review invite via WhatsApp' })
  @ApiResponse({ status: 200, description: 'Invite sent successfully' })
  async sendInvite(@Body() dto: SendInviteDto) {
    return this.invitesService.sendInvite(dto);
  }

  @Post('bulk')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send bulk review invites' })
  @ApiResponse({ status: 200, description: 'Bulk invites processed' })
  async sendBulkInvites(@Body() dto: BulkInviteDto) {
    return this.invitesService.sendBulkInvites(dto);
  }

  @Get(':id/status')
  @ApiOperation({ summary: 'Check invite status' })
  @ApiResponse({ status: 200, description: 'Invite status retrieved' })
  async getInviteStatus(@Param('id') id: string) {
    return this.invitesService.getInviteStatus(id);
  }
}