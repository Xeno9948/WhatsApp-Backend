import { Injectable, Logger } from '@nestjs/common';
import { InvitesService } from '../portal/invites.service';

@Injectable()
export class PluginsService {
  private readonly logger = new Logger(PluginsService.name);

  constructor(private invitesService: InvitesService) {}

  async handleOrderFulfillment(
    clientId: string,
    orderData: {
      orderId: string;
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      city?: string;
    },
  ) {
    try {
      this.logger.log(
        `Processing order fulfillment for client ${clientId}, order ${orderData.orderId}`,
      );

      // Send review invite
      const result = await this.invitesService.sendInvite({
        clientId,
        customer: {
          phone: orderData.customerPhone,
          name: orderData.customerName,
          email: orderData.customerEmail,
          city: orderData.city,
        },
        orderReference: orderData.orderId,
      });

      this.logger.log(
        `Review invite created for order ${orderData.orderId}: ${result.inviteId}`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `Error handling order fulfillment: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}