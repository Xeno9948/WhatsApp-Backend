import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';

export interface CreateClientDto {
  name: string;
  slug: string;
  kiyohCredentials?: {
    platform: 'kiyoh' | 'klantenvertellen';
    locationId: string;
    apiToken: string;
    tenantId: number;
  };
  whatsappConfig?: {
    wabaId: string;
    phoneNumberId: string;
    accessToken: string;
    businessPhone: string;
  };
  settings?: {
    companyDisplayName?: string;
    defaultLanguage?: string;
    reviewDelayDays?: number;
    autoSubmit?: boolean;
  };
}

@Injectable()
export class ClientsService {
  private readonly logger = new Logger(ClientsService.name);

  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
  ) { }

  async createClient(dto: CreateClientDto) {
    try {
      // Check if slug already exists
      const existing = await this.prisma.client.findUnique({
        where: { slug: dto.slug },
      });

      if (existing) {
        throw new ConflictException(`Client with slug '${dto.slug}' already exists`);
      }

      // Prepare client data
      const apiKey = `sk_live_${this.crypto.encrypt(Date.now().toString()).toString('hex').substring(0, 24)}`;

      const clientData: any = {
        name: dto.name,
        slug: dto.slug,
        apiKey: apiKey,
        status: 'active',
        settings: {
          create: {
            companyDisplayName: dto.settings?.companyDisplayName || dto.name,
            defaultLanguage: dto.settings?.defaultLanguage || 'en',
            reviewDelayDays: dto.settings?.reviewDelayDays ?? 3,
            autoSubmit: dto.settings?.autoSubmit ?? false,
          },
        },
      };

      // Add credentials if provided
      if (dto.kiyohCredentials) {
        clientData.kiyohCredentials = {
          create: {
            platform: dto.kiyohCredentials.platform,
            locationId: dto.kiyohCredentials.locationId,
            apiTokenEncrypted: this.crypto.encrypt(dto.kiyohCredentials.apiToken),
            tenantId: dto.kiyohCredentials.tenantId,
          },
        };
      }

      // Create client with credentials
      const client = await this.prisma.client.create({
        data: clientData,
        include: {
          kiyohCredentials: true,
          settings: true,
        },
      });

      // Add WhatsApp config if provided
      if (dto.whatsappConfig) {
        await this.prisma.clientWhatsappConfig.create({
          data: {
            clientId: client.id,
            wabaId: dto.whatsappConfig.wabaId,
            phoneNumberId: dto.whatsappConfig.phoneNumberId,
            accessTokenEncrypted: this.crypto.encrypt(dto.whatsappConfig.accessToken),
            businessPhone: dto.whatsappConfig.businessPhone,
          },
        });
      }

      this.logger.log(`Client created: ${client.id} (${client.name})`);

      return {
        clientId: client.id,
        name: client.name,
        slug: client.slug,
        apiKey: client.apiKey,
        status: client.status,
      };
    } catch (error) {
      this.logger.error(`Error creating client: ${error.message}`, error.stack);
      throw error;
    }
  }

  async listClients() {
    return this.prisma.client.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        apiKey: true,
        status: true,
      },
    });
  }

  async getClient(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        settings: true,
        kiyohCredentials: {
          select: {
            id: true,
            platform: true,
            locationId: true,
            tenantId: true,
            isActive: true,
          },
        },
        whatsappConfig: {
          select: {
            id: true,
            businessPhone: true,
            isActive: true,
          },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(`Client ${clientId} not found`);
    }

    return client;
  }

  async getClientStats(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      throw new NotFoundException(`Client ${clientId} not found`);
    }

    // Get review statistics
    const totalInvites = await this.prisma.reviewInvite.count({
      where: { clientId },
    });

    const sentInvites = await this.prisma.reviewInvite.count({
      where: { clientId, status: 'sent' },
    });

    const completedInvites = await this.prisma.reviewInvite.count({
      where: { clientId, status: 'completed' },
    });

    const submittedReviews = await this.prisma.reviewSubmission.count({
      where: { clientId, status: 'submitted' },
    });

    const avgRating = await this.prisma.reviewSubmission.aggregate({
      where: { clientId, status: 'submitted' },
      _avg: { rating: true },
    });

    return {
      clientId,
      clientName: client.name,
      stats: {
        totalInvites,
        sentInvites,
        completedInvites,
        submittedReviews,
        responseRate:
          sentInvites > 0 ? (completedInvites / sentInvites) * 100 : 0,
        averageRating: avgRating._avg.rating || 0,
      },
    };
  }

  async updateSettings(clientId: string, settings: any) {
    try {
      const client = await this.prisma.client.findUnique({
        where: { id: clientId },
      });

      if (!client) {
        throw new NotFoundException(`Client ${clientId} not found`);
      }

      const updatedSettings = await this.prisma.clientSettings.update({
        where: { clientId },
        data: settings,
      });

      this.logger.log(`Settings updated for client: ${clientId}`);
      return updatedSettings;
    } catch (error) {
      this.logger.error(`Error updating settings: ${error.message}`, error.stack);
      throw error;
    }
  }
}