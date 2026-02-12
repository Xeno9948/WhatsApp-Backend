import { Controller, Post, Body, Headers, Logger, HttpCode, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { PluginsService } from './plugins.service';

@ApiTags('Plugin Webhooks - WooCommerce')
@Controller('api/webhooks/woocommerce')
export class WooCommerceWebhookController {
  private readonly logger = new Logger(WooCommerceWebhookController.name);

  constructor(private pluginsService: PluginsService) {}

  @Post(':clientId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Handle WooCommerce order completed webhook' })
  @ApiParam({ name: 'clientId', description: 'Client UUID' })
  async handleOrderCompleted(
    @Param('clientId') clientId: string,
    @Body() body: any,
    @Headers('x-wc-webhook-signature') signature: string,
  ) {
    this.logger.log(`Received WooCommerce webhook for order ${body.id}`);

    try {
      // Verify webhook signature (simplified for MVP)
      // In production, implement proper HMAC verification

      // Only process completed orders
      if (body.status !== 'completed') {
        return { status: 'ignored', reason: 'Order not completed' };
      }

      // Extract customer data
      const orderData = {
        orderId: body.id?.toString() || body.number?.toString(),
        customerName: `${body.billing?.first_name || ''} ${body.billing?.last_name || ''}`.trim(),
        customerEmail: body.billing?.email || '',
        customerPhone: body.billing?.phone || '',
        city: body.billing?.city,
      };

      if (!orderData.customerPhone) {
        this.logger.warn(`No phone number for order ${orderData.orderId}`);
        return { status: 'skipped', reason: 'No phone number' };
      }

      // Process the order
      const result = await this.pluginsService.handleOrderFulfillment(
        clientId,
        orderData,
      );

      return { status: 'processed', result };
    } catch (error) {
      this.logger.error(
        `Error processing WooCommerce webhook: ${error.message}`,
        error.stack,
      );
      return { status: 'error', message: error.message };
    }
  }
}