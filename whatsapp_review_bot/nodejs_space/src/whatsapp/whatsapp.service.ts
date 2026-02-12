import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/database/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import axios from 'axios';
import * as twilio from 'twilio';

export interface WhatsAppMessage {
  messaging_product: 'whatsapp';
  recipient_type?: 'individual';
  to: string;
  type: 'text' | 'template';
  text?: {
    body: string;
    preview_url?: boolean;
  };
  template?: {
    name: string;
    language: {
      code: string;
    };
    components?: any[];
  };
}

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);
  private readonly apiVersion = 'v21.0';
  private twilioClient: twilio.Twilio | null = null;
  private twilioWhatsAppNumber: string | null = null;
  private useTwilio: boolean = false;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private crypto: CryptoService,
  ) {
    // Check if Twilio credentials are configured
    const twilioAccountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID');
    const twilioAuthToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
    this.twilioWhatsAppNumber = this.configService.get<string>('TWILIO_WHATSAPP_NUMBER') || null;

    if (twilioAccountSid && twilioAuthToken && this.twilioWhatsAppNumber) {
      this.twilioClient = twilio.default(twilioAccountSid, twilioAuthToken);
      this.useTwilio = true;
      this.logger.log('Twilio WhatsApp client initialized');
    } else {
      this.logger.log('Using Meta WhatsApp Cloud API (client-specific)');
    }
  }

  async sendMessage(
    clientId: string,
    phoneNumber: string,
    message: WhatsAppMessage,
  ): Promise<{ messageId: string }> {
    try {
      // If Twilio is configured, use it (shared across all clients)
      if (this.useTwilio && this.twilioClient) {
        return await this.sendViaTwilio(phoneNumber, message);
      }

      // 1. Check for Global Meta Cloud API Config (Env Vars)
      let accessToken = this.configService.get<string>('WHATSAPP_ACCESS_TOKEN');
      let phoneNumberId = this.configService.get<string>('WHATSAPP_PHONE_NUMBER_ID');

      // 2. Fallback to Global Meta Cloud API Config (Database)
      if (!accessToken || !phoneNumberId) {
        const dbConfigs = await this.prisma.globalConfig.findMany({
          where: {
            key: {
              in: ['whatsappAccessToken', 'whatsappPhoneNumberId'],
            },
          },
        });

        const configs = dbConfigs.reduce((acc, c) => {
          acc[c.key] = c.value;
          return acc;
        }, {} as Record<string, string>);

        accessToken = accessToken || configs['whatsappAccessToken'];
        phoneNumberId = phoneNumberId || configs['whatsappPhoneNumberId'];
      }

      // 3. Fallback to Client-Specific Config if Global is still missing
      if (!accessToken || !phoneNumberId) {
        const config = await this.prisma.clientWhatsappConfig.findUnique({
          where: { clientId },
        });

        if (!config || !config.isActive) {
          throw new Error(
            `WhatsApp not configured for client ${clientId} and no global config found`,
          );
        }

        accessToken = this.crypto.decrypt(config.accessTokenEncrypted);
        phoneNumberId = config.phoneNumberId;
      }

      const url = `https://graph.facebook.com/${this.apiVersion}/${phoneNumberId}/messages`;

      const response = await axios.post(
        url,
        {
          ...message,
          to: phoneNumber,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      this.logger.log(
        `Message sent to ${phoneNumber}: ${response.data.messages[0].id}`,
      );

      return { messageId: response.data.messages[0].id };
    } catch (error) {
      this.logger.error(
        `Failed to send WhatsApp message: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  private async sendViaTwilio(
    phoneNumber: string,
    message: WhatsAppMessage,
  ): Promise<{ messageId: string }> {
    if (!this.twilioClient || !this.twilioWhatsAppNumber) {
      throw new Error('Twilio client not initialized');
    }

    const formattedTo = phoneNumber.startsWith('+') ? phoneNumber : `+${phoneNumber}`;
    const from = `whatsapp:${this.twilioWhatsAppNumber}`;
    const to = `whatsapp:${formattedTo}`;

    let twilioMessage;

    if (message.type === 'text' && message.text) {
      // Plain text message (for responses after initial contact)
      this.logger.log(`Sending WhatsApp text via Twilio from ${from} to ${to}`);

      twilioMessage = await this.twilioClient.messages.create({
        from,
        to,
        body: message.text.body,
      });
    } else if (message.type === 'template' && message.template) {
      // Template message (for initial contact)
      this.logger.log(`Sending WhatsApp template via Twilio from ${from} to ${to}`);

      // Extract template variables from components
      const variables: Record<string, string> = {};
      if (message.template.components) {
        message.template.components.forEach((component: any) => {
          if (component.type === 'BODY' && component.parameters) {
            component.parameters.forEach((param: any, index: number) => {
              variables[`${index + 1}`] = param.text || '';
            });
          }
        });
      }

      twilioMessage = await this.twilioClient.messages.create({
        from,
        to,
        contentSid: message.template.name, // This is the template ID
        contentVariables: JSON.stringify(variables),
      });
    } else {
      throw new Error('Invalid message type');
    }

    this.logger.log(`Message sent via Twilio: ${twilioMessage.sid}`);
    return { messageId: twilioMessage.sid };
  }

  async sendTextMessage(
    clientId: string,
    phoneNumber: string,
    text: string,
  ): Promise<{ messageId: string }> {
    return this.sendMessage(clientId, phoneNumber, {
      messaging_product: 'whatsapp',
      to: phoneNumber,
      type: 'text',
      text: {
        body: text,
        preview_url: true,
      },
    });
  }

  async sendTemplateMessage(
    clientId: string,
    phoneNumber: string,
    templateName: string,
    languageCode: string,
    components?: any[],
  ): Promise<{ messageId: string }> {
    return this.sendMessage(clientId, phoneNumber, {
      messaging_product: 'whatsapp',
      to: phoneNumber,
      type: 'template',
      template: {
        name: templateName,
        language: {
          code: languageCode,
        },
        components,
      },
    });
  }

  verifyWebhook(mode: string, token: string, challenge: string): string | null {
    const verifyToken = this.configService.get<string>('WHATSAPP_VERIFY_TOKEN') || 'default-verify-token-12345';

    if (mode === 'subscribe' && token === verifyToken) {
      this.logger.log('Webhook verified successfully');
      return challenge;
    }

    this.logger.warn('Webhook verification failed');
    return null;
  }
}