import { Controller, Post, Get, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import type { CreateClientDto } from './clients.service';
import { ApiKeyGuard } from '../common/guards/api-key.guard';

@ApiTags('Portal API - Clients')
@Controller('api/clients')
// @UseGuards(ApiKeyGuard)
// @ApiBearerAuth()
export class ClientsController {
  constructor(private clientsService: ClientsService) { }

  @Get()
  @ApiOperation({ summary: 'List all clients' })
  @ApiResponse({ status: 200, description: 'List of clients retrieved' })
  async listClients() {
    return this.clientsService.listClients();
  }

  @Post()
  @ApiOperation({ summary: 'Create a new client' })
  @ApiResponse({ status: 201, description: 'Client created successfully' })
  async createClient(@Body() dto: CreateClientDto) {
    return this.clientsService.createClient(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get client details' })
  @ApiResponse({ status: 200, description: 'Client details retrieved' })
  async getClient(@Param('id') id: string) {
    return this.clientsService.getClient(id);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get client review statistics' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved' })
  async getClientStats(@Param('id') id: string) {
    return this.clientsService.getClientStats(id);
  }

  @Patch(':id/settings')
  @ApiOperation({ summary: 'Update client settings' })
  @ApiResponse({ status: 200, description: 'Settings updated successfully' })
  async updateSettings(@Param('id') id: string, @Body() settings: any) {
    return this.clientsService.updateSettings(id, settings);
  }
}