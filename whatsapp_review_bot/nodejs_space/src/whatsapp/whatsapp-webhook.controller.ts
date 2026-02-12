import { Controller, Post, Get, Body, Query, Logger, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { WhatsAppService } from './whatsapp.service';
import { ConversationService } from '../conversation/conversation.service';

@ApiTags('WhatsApp Webhooks')
@Controller('webhooks/whatsapp')
export class WhatsAppWebhookController {
  private readonly logger = new Logger(WhatsAppWebhookController.name);

  constructor(
    private whatsappService: WhatsAppService,
    private conversationService: ConversationService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Verify WhatsApp webhook' })
  verifyWebhook(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const result = this.whatsappService.verifyWebhook(mode, token, challenge);
    
    if (result) {
      return result;
    }
    
    return { error: 'Verification failed' };
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Receive WhatsApp webhook events' })
  async handleWebhook(@Body() body: any) {
    this.logger.log(`Received webhook: ${JSON.stringify(body)}`);

    try {
      // WhatsApp sends a test webhook on setup
      if (!body.entry || body.entry.length === 0) {
        return { status: 'ok' };
      }

      for (const entry of body.entry) {
        if (!entry.changes || entry.changes.length === 0) continue;

        for (const change of entry.changes) {
          if (change.field !== 'messages') continue;

          const value = change.value;

          // Handle incoming messages
          if (value.messages && value.messages.length > 0) {
            for (const message of value.messages) {
              await this.handleIncomingMessage(message, value.metadata);
            }
          }

          // Handle message status updates
          if (value.statuses && value.statuses.length > 0) {
            for (const status of value.statuses) {
              await this.handleMessageStatus(status);
            }
          }
        }
      }

      return { status: 'ok' };
    } catch (error) {
      this.logger.error(`Error processing webhook: ${error.message}`, error.stack);
      // Return 200 to prevent WhatsApp from retrying
      return { status: 'error', message: error.message };
    }
  }

  private async handleIncomingMessage(message: any, metadata: any) {
    try {
      // Only process text messages
      if (message.type !== 'text') {
        this.logger.log(`Ignoring non-text message type: ${message.type}`);
        return;
      }

      const senderPhone = message.from;
      const messageText = message.text.body;
      const waMessageId = message.id;

      this.logger.log(`Processing message from ${senderPhone}: ${messageText}`);

      // Route to conversation service
      await this.conversationService.handleIncomingMessage(
        senderPhone,
        messageText,
        waMessageId,
      );
    } catch (error) {
      this.logger.error(
        `Error handling incoming message: ${error.message}`,
        error.stack,
      );
    }
  }

  private async handleMessageStatus(status: any) {
    try {
      const waMessageId = status.id;
      const statusValue = status.status; // sent, delivered, read, failed

      this.logger.log(
        `Message ${waMessageId} status: ${statusValue}`,
      );

      // Update message log with status
      await this.conversationService.updateMessageStatus(
        waMessageId,
        statusValue,
      );
    } catch (error) {
      this.logger.error(
        `Error handling message status: ${error.message}`,
        error.stack,
      );
    }
  }
}