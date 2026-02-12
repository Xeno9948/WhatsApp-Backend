import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { LlmService } from '../llm/llm.service';
import { KiyohService } from '../kiyoh/kiyoh.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';

type ConversationStateType =
  | 'idle'
  | 'greeting_sent'
  | 'awaiting_experience'
  | 'awaiting_rating'
  | 'processing'
  | 'confirmation_sent'
  | 'awaiting_confirmation'
  | 'submitting'
  | 'completed'
  | 'failed'
  | 'expired';

@Injectable()
export class ConversationService {
  private readonly logger = new Logger(ConversationService.name);

  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
    private llm: LlmService,
    private kiyoh: KiyohService,
    private whatsapp: WhatsAppService,
  ) {}

  async handleIncomingMessage(
    senderPhone: string,
    messageText: string,
    waMessageId: string,
  ): Promise<void> {
    try {
      const phoneHash = this.crypto.hashPhone(senderPhone);

      // Find active conversation
      const conversation = await this.prisma.conversationState.findFirst({
        where: {
          customer: { phoneHash },
          currentState: {
            notIn: ['completed', 'idle', 'expired', 'failed'],
          },
        },
        include: {
          customer: true,
          invite: true,
          client: { include: { settings: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!conversation) {
        this.logger.log(`No active conversation for ${senderPhone}`);
        // Check if there's a pending invite
        const pendingInvite = await this.prisma.reviewInvite.findFirst({
          where: {
            customer: { phoneHash },
            status: 'sent',
          },
          include: {
            customer: true,
            client: { include: { settings: true } },
          },
          orderBy: { sentAt: 'desc' },
        });

        if (pendingInvite) {
          // Create conversation state
          const newConvo = await this.prisma.conversationState.create({
            data: {
              inviteId: pendingInvite.id,
              customerId: pendingInvite.customerId,
              clientId: pendingInvite.clientId,
              currentState: 'awaiting_review',
            },
          });

          await this.processMessage(
            newConvo.id,
            pendingInvite.clientId,
            pendingInvite.customerId,
            messageText,
            waMessageId,
          );
        } else {
          // Unknown sender - send generic response
          this.logger.log(`Unknown sender ${senderPhone}, no pending invite`);
        }
        return;
      }

      // Log the message
      await this.logMessage(
        conversation.clientId,
        conversation.customerId,
        conversation.inviteId,
        'inbound',
        messageText,
        waMessageId,
      );

      // Update conversation metadata
      await this.prisma.conversationState.update({
        where: { id: conversation.id },
        data: {
          messagesReceived: { increment: 1 },
          lastMessageAt: new Date(),
        },
      });

      // Process based on current state
      await this.processMessage(
        conversation.id,
        conversation.clientId,
        conversation.customerId,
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

  private async processMessage(
    conversationId: string,
    clientId: string,
    customerId: string,
    messageText: string,
    waMessageId: string,
  ): Promise<void> {
    const conversation = await this.prisma.conversationState.findUnique({
      where: { id: conversationId },
      include: {
        customer: true,
        invite: true,
        client: { include: { settings: true } },
      },
    });

    if (!conversation) return;

    const state = conversation.currentState as ConversationStateType;
    const companyName =
      conversation.client.settings?.companyDisplayName ||
      conversation.client.name;

    try {
      // Step 1: After greeting, ask for experience
      if (state === 'greeting_sent') {
        await this.prisma.conversationState.update({
          where: { id: conversationId },
          data: { currentState: 'awaiting_experience' },
        });

        const experienceMsg = `Thank you for taking the time to share your feedback! 😊\n\nWe'd love to hear about your experience with ${companyName}. Please tell us what you thought:`;

        await this.whatsapp.sendTextMessage(
          clientId,
          conversation.customer.phoneNumber,
          experienceMsg,
        );

        return;
      }

      // Step 2: Receive experience, ask for rating & recommendation
      if (state === 'awaiting_experience') {
        // Store the experience text
        await this.prisma.conversationState.update({
          where: { id: conversationId },
          data: {
            extractedText: messageText,
            currentState: 'awaiting_rating',
          },
        });

        const ratingMsg = `Thank you for sharing! 🙏\n\nNow, we have two quick questions:\n\n1️⃣ On a scale of 0-10, how would you rate your overall experience?\n\n2️⃣ Would you recommend ${companyName} to others? (Yes/No)`;

        await this.whatsapp.sendTextMessage(
          clientId,
          conversation.customer.phoneNumber,
          ratingMsg,
        );

        return;
      }

      // Step 3: Extract rating & recommendation
      if (state === 'awaiting_rating') {
        await this.prisma.conversationState.update({
          where: { id: conversationId },
          data: { currentState: 'processing' },
        });

        const extracted = await this.llm.extractReviewData(
          messageText,
          companyName,
        );

        // Get the stored experience text
        const experienceText = conversation.extractedText || '';

        // Update conversation with complete data
        await this.prisma.conversationState.update({
          where: { id: conversationId },
          data: {
            extractedRating: extracted.rating,
            extractedOneLiner: experienceText.substring(0, 100), // First 100 chars as one-liner
            extractedRecommend: extracted.recommendation,
            extractionConfidence: extracted.ratingConfidence,
          },
        });

        // If rating is missing, ask again
        if (!extracted.rating) {
          await this.prisma.conversationState.update({
            where: { id: conversationId },
            data: { currentState: 'awaiting_rating' },
          });

          await this.whatsapp.sendTextMessage(
            clientId,
            conversation.customer.phoneNumber,
            `I didn't catch your rating. Could you please provide a number from 0-10?\n\nFor example: "8" or "9/10"`,
          );

          return;
        }

        // Check if auto-submit is enabled
        if (conversation.client.settings?.autoSubmit) {
          await this.submitReview(conversationId);
          return;
        }

        // Send confirmation
        const confirmationMsg = this.buildConfirmationMessage(
          extracted.rating,
          experienceText,
          extracted.recommendation,
        );

        await this.whatsapp.sendTextMessage(
          clientId,
          conversation.customer.phoneNumber,
          confirmationMsg,
        );

        await this.prisma.conversationState.update({
          where: { id: conversationId },
          data: { currentState: 'awaiting_confirmation' },
        });

        return;
      }

      // Step 4: Handle confirmation
      if (state === 'awaiting_confirmation') {
        if (
          messageText.toLowerCase().includes('yes') ||
          messageText.toLowerCase().includes('confirm')
        ) {
          await this.submitReview(conversationId);
          return;
        } else if (
          messageText.toLowerCase().includes('edit') ||
          messageText.toLowerCase().includes('change')
        ) {
          // Reset to awaiting experience
          await this.prisma.conversationState.update({
            where: { id: conversationId },
            data: {
              currentState: 'awaiting_experience',
              extractedText: null,
              extractedRating: null,
              extractedRecommend: null,
            },
          });

          await this.whatsapp.sendTextMessage(
            clientId,
            conversation.customer.phoneNumber,
            `No problem! Let's start over.\n\nPlease share your experience with ${companyName}:`,
          );

          return;
        }
      }
    } catch (error) {
      this.logger.error(
        `Error processing message: ${error.message}`,
        error.stack,
      );

      await this.prisma.conversationState.update({
        where: { id: conversationId },
        data: { currentState: 'failed' },
      });

      await this.whatsapp.sendTextMessage(
        clientId,
        conversation.customer.phoneNumber,
        "Sorry, we encountered an error processing your review. Please try again or contact support.",
      );
    }
  }

  private async submitReview(conversationId: string): Promise<void> {
    const conversation = await this.prisma.conversationState.findUnique({
      where: { id: conversationId },
      include: {
        customer: true,
        invite: true,
        client: { include: { settings: true } },
      },
    });

    if (!conversation) return;

    await this.prisma.conversationState.update({
      where: { id: conversationId },
      data: { currentState: 'submitting' },
    });

    try {
      // Create review submission record
      const submission = await this.prisma.reviewSubmission.create({
        data: {
          inviteId: conversation.inviteId,
          clientId: conversation.clientId,
          customerId: conversation.customerId,
          rating: conversation.extractedRating!,
          reviewText:
            conversation.extractedText ||
            conversation.extractedOneLiner ||
            '',
          oneLiner: conversation.extractedOneLiner || '',
          recommendation: conversation.extractedRecommend,
          customerName: conversation.customer.name || 'Anonymous',
          customerCity: conversation.customer.city || '',
          customerEmail: conversation.customer.email || '',
          kiyohLocationId: conversation.invite.kiyohLocationId,
        },
      });

      // Get credentials for platform info
      const credentials = await this.kiyoh.getCredentials(
        conversation.clientId,
        conversation.invite.kiyohLocationId,
      );

      // Submit to Kiyoh
      const result = await this.kiyoh.submitReview(
        conversation.clientId,
        conversation.invite.kiyohLocationId,
        {
          rating: conversation.extractedRating!,
          reviewText:
            conversation.extractedText ||
            conversation.extractedOneLiner ||
            '',
          oneLiner: conversation.extractedOneLiner || '',
          recommendation: conversation.extractedRecommend || false,
          customerName: conversation.customer.name || 'Anonymous',
          customerCity: conversation.customer.city || '',
          customerEmail: conversation.customer.email || '',
          locale: conversation.invite.language,
        },
      );

      if (result.success) {
        // Update submission and conversation
        await this.prisma.reviewSubmission.update({
          where: { id: submission.id },
          data: {
            status: 'submitted',
            submittedAt: new Date(),
            responsePayload: result.response,
          },
        });

        await this.prisma.conversationState.update({
          where: { id: conversationId },
          data: { currentState: 'completed' },
        });

        await this.prisma.reviewInvite.update({
          where: { id: conversation.inviteId },
          data: { status: 'completed' },
        });

        // Generate review page link
        const reviewPageUrl = this.kiyoh.generateReviewPageLink(
          credentials.platform,
          conversation.invite.kiyohLocationId,
        );

        // Send success message with review link
        const successMsg =
          conversation.client.settings?.successTemplate ||
          `🎉 Thank you ${conversation.customer.name || 'so much'}! Your review has been published successfully.\n\n✨ Your feedback helps ${conversation.client.name} improve their service and helps others make informed decisions.\n\n📖 View your published review here:\n${reviewPageUrl}\n\nHave a wonderful day! 🙏`;

        await this.whatsapp.sendTextMessage(
          conversation.clientId,
          conversation.customer.phoneNumber,
          successMsg,
        );
      } else {
        // Submission failed - send fallback link
        await this.handleSubmissionFailure(conversationId, submission.id);
      }
    } catch (error) {
      this.logger.error(
        `Error submitting review: ${error.message}`,
        error.stack,
      );

      await this.prisma.conversationState.update({
        where: { id: conversationId },
        data: { currentState: 'failed' },
      });
    }
  }

  private async handleSubmissionFailure(
    conversationId: string,
    submissionId: string,
  ): Promise<void> {
    const conversation = await this.prisma.conversationState.findUnique({
      where: { id: conversationId },
      include: {
        customer: true,
        invite: true,
        client: { include: { settings: true } },
      },
    });

    if (!conversation || !conversation.client.settings?.enableFallbackLink)
      return;

    try {
      // Get Kiyoh credentials to determine platform
      const credentials = await this.kiyoh.getCredentials(
        conversation.clientId,
        conversation.invite.kiyohLocationId,
      );

      // Generate fallback invite link
      const inviteLink = this.kiyoh.generateInviteLink(
        credentials.platform,
        conversation.invite.kiyohLocationId,
        conversation.client.name,
        {
          language: conversation.invite.language,
          name: conversation.customer.name || undefined,
          email: conversation.customer.email || undefined,
          city: conversation.customer.city || undefined,
          referenceCode: conversation.invite.orderReference || undefined,
        },
      );

      // Update submission record
      await this.prisma.reviewSubmission.update({
        where: { id: submissionId },
        data: {
          status: 'fallback_sent',
          fallbackLinkSent: true,
          fallbackLink: inviteLink,
        },
      });

      // Send fallback message
      const fallbackMsg =
        conversation.client.settings?.fallbackTemplate ||
        `Thanks for your feedback!\n\nTo complete your review, please click this link:\n${inviteLink}\n\nIt only takes a minute! ⭐`;

      await this.whatsapp.sendTextMessage(
        conversation.clientId,
        conversation.customer.phoneNumber,
        fallbackMsg.replace('{{invite_link}}', inviteLink),
      );

      await this.prisma.conversationState.update({
        where: { id: conversationId },
        data: { currentState: 'completed' },
      });
    } catch (error) {
      this.logger.error(
        `Error handling submission failure: ${error.message}`,
        error.stack,
      );
    }
  }

  private buildConfirmationMessage(
    rating: number,
    reviewText: string,
    recommendation: boolean | null,
  ): string {
    let msg = `Perfect! Here's a summary of your review:\n\n`;
    msg += `⭐ Rating: ${rating}/10\n`;
    msg += `📝 Review: "${reviewText.substring(0, 100)}${reviewText.length > 100 ? '...' : ''}"\n`;
    if (recommendation !== null) {
      msg += `👍 Would recommend: ${recommendation ? 'Yes' : 'No'}\n`;
    }
    msg += `\nReply "YES" to submit, or "EDIT" to make changes.`;

    return msg;
  }

  async updateMessageStatus(
    waMessageId: string,
    status: string,
  ): Promise<void> {
    try {
      await this.prisma.messageLog.updateMany({
        where: { waMessageId },
        data: { status },
      });
    } catch (error) {
      this.logger.error(
        `Error updating message status: ${error.message}`,
      );
    }
  }

  private async logMessage(
    clientId: string,
    customerId: string,
    inviteId: string,
    direction: 'inbound' | 'outbound',
    content: string,
    waMessageId?: string,
    aiExtraction?: any,
  ): Promise<void> {
    try {
      await this.prisma.messageLog.create({
        data: {
          clientId,
          customerId,
          inviteId,
          direction,
          content,
          waMessageId,
          messageType: 'text',
          aiExtraction,
        },
      });
    } catch (error) {
      this.logger.error(`Error logging message: ${error.message}`);
    }
  }
}