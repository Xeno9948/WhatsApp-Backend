import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/database/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';

export interface SendInviteDto {
  clientId: string;
  customer: {
    phone: string;
    name: string;
    email?: string;
    city?: string;
  };
  orderReference?: string;
  delayMinutes?: number;
  language?: string;
}

export interface BulkInviteDto {
  clientId: string;
  customers: Array<{
    phone: string;
    name: string;
    email?: string;
    city?: string;
    orderReference?: string;
  }>;
  delayMinutes?: number;
  language?: string;
}

@Injectable()
export class InvitesService {
  private readonly logger = new Logger(InvitesService.name);

  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
    private whatsapp: WhatsAppService,
    private config: ConfigService,
  ) {}

  async sendInvite(dto: SendInviteDto) {
    try {
      // Get client and settings
      const client = await this.prisma.client.findUnique({
        where: { id: dto.clientId },
        include: { settings: true, kiyohCredentials: true },
      });

      if (!client) {
        throw new NotFoundException(`Client ${dto.clientId} not found`);
      }

      // Get or create customer
      const phoneHash = this.crypto.hashPhone(dto.customer.phone);
      let customer = await this.prisma.customer.findUnique({
        where: {
          clientId_phoneHash: {
            clientId: dto.clientId,
            phoneHash,
          },
        },
      });

      if (!customer) {
        customer = await this.prisma.customer.create({
          data: {
            clientId: dto.clientId,
            phoneNumber: dto.customer.phone,
            phoneHash,
            name: dto.customer.name,
            email: dto.customer.email,
            city: dto.customer.city,
          },
        });
      } else {
        // Update customer info
        customer = await this.prisma.customer.update({
          where: { id: customer.id },
          data: {
            name: dto.customer.name,
            email: dto.customer.email || customer.email,
            city: dto.customer.city || customer.city,
          },
        });
      }

      // Get Kiyoh location ID (use first active credential)
      const kiyohCred = client.kiyohCredentials.find((c) => c.isActive);
      if (!kiyohCred) {
        throw new Error(`No active Kiyoh credentials for client ${dto.clientId}`);
      }

      // Calculate scheduled time
      const delayMinutes = dto.delayMinutes ?? (client.settings?.reviewDelayDays ? client.settings.reviewDelayDays * 1440 : 0);
      const scheduledFor = new Date(Date.now() + delayMinutes * 60 * 1000);

      // Create review invite
      const invite = await this.prisma.reviewInvite.create({
        data: {
          clientId: dto.clientId,
          customerId: customer.id,
          orderReference: dto.orderReference,
          scheduledFor,
          kiyohLocationId: kiyohCred.locationId,
          language: dto.language || client.settings?.defaultLanguage || 'en',
          status: delayMinutes === 0 ? 'pending' : 'pending',
        },
      });

      // If immediate, send now
      if (delayMinutes === 0) {
        await this.sendInviteNow(invite.id);
      }

      this.logger.log(
        `Invite ${invite.id} created for customer ${customer.phoneNumber}`,
      );

      return {
        inviteId: invite.id,
        status: delayMinutes === 0 ? 'sent' : 'scheduled',
        scheduledFor,
      };
    } catch (error) {
      this.logger.error(
        `Error sending invite: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  async sendBulkInvites(dto: BulkInviteDto) {
    const results = [];

    for (const customer of dto.customers) {
      try {
        const result = await this.sendInvite({
          clientId: dto.clientId,
          customer,
          orderReference: customer.orderReference,
          delayMinutes: dto.delayMinutes,
          language: dto.language,
        });
        results.push({ success: true, customer: customer.phone, ...result });
      } catch (error) {
        this.logger.error(
          `Error sending invite to ${customer.phone}: ${error.message}`,
        );
        results.push({
          success: false,
          customer: customer.phone,
          error: error.message,
        });
      }
    }

    return {
      total: dto.customers.length,
      successful: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      results,
    };
  }

  async sendInviteNow(inviteId: string): Promise<void> {
    try {
      const invite = await this.prisma.reviewInvite.findUnique({
        where: { id: inviteId },
        include: {
          customer: true,
          client: { include: { settings: true } },
        },
      });

      if (!invite) {
        throw new NotFoundException(`Invite ${inviteId} not found`);
      }

      // Build greeting message using WhatsApp template
      const companyName =
        invite.client.settings?.companyDisplayName || invite.client.name;
      const customerName = invite.customer.name || 'there';

      // Get template ID from config
      const templateId = this.config.get<string>('WHATSAPP_TEMPLATE_ID');
      if (!templateId) {
        throw new Error('WHATSAPP_TEMPLATE_ID not configured');
      }

      // Send WhatsApp template message (required for initial contact)
      const result = await this.whatsapp.sendTemplateMessage(
        invite.clientId,
        invite.customer.phoneNumber,
        templateId,
        'en',
        [
          {
            type: 'BODY',
            parameters: [
              { type: 'text', text: customerName },
              { type: 'text', text: companyName },
            ],
          },
        ],
      );

      // Update invite status
      await this.prisma.reviewInvite.update({
        where: { id: inviteId },
        data: {
          status: 'sent',
          sentAt: new Date(),
          waMessageId: result.messageId,
        },
      });

      // Create conversation state
      await this.prisma.conversationState.create({
        data: {
          inviteId: invite.id,
          customerId: invite.customerId,
          clientId: invite.clientId,
          currentState: 'greeting_sent',
        },
      });

      this.logger.log(`Invite ${inviteId} sent successfully`);
    } catch (error) {
      this.logger.error(
        `Error sending invite now: ${error.message}`,
        error.stack,
      );

      // Update invite status to failed
      await this.prisma.reviewInvite.update({
        where: { id: inviteId },
        data: { status: 'failed' },
      });

      throw error;
    }
  }

  async getInviteStatus(inviteId: string) {
    const invite = await this.prisma.reviewInvite.findUnique({
      where: { id: inviteId },
      include: {
        customer: true,
        conversationState: true,
        reviewSubmission: true,
      },
    });

    if (!invite) {
      throw new NotFoundException(`Invite ${inviteId} not found`);
    }

    return {
      inviteId: invite.id,
      status: invite.status,
      scheduledFor: invite.scheduledFor,
      sentAt: invite.sentAt,
      customer: {
        name: invite.customer.name,
        phone: invite.customer.phoneNumber,
      },
      conversationState: invite.conversationState?.currentState,
      reviewSubmitted: !!invite.reviewSubmission,
      submissionStatus: invite.reviewSubmission?.status,
    };
  }
}