import { Controller, Post, Body, Headers, Logger, HttpCode, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { PluginsService } from './plugins.service';

@ApiTags('Plugin Webhooks - Shopify')
@Controller('api/webhooks/shopify')
export class ShopifyWebhookController {
  private readonly logger = new Logger(ShopifyWebhookController.name);

  constructor(private pluginsService: PluginsService) {}

  @Post(':clientId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Handle Shopify order fulfillment webhook' })
  @ApiParam({ name: 'clientId', description: 'Client UUID' })
  async handleOrderFulfillment(
    @Param('clientId') clientId: string,
    @Body() body: any,
    @Headers('x-shopify-topic') topic: string,
    @Headers('x-shopify-hmac-sha256') hmac: string,
  ) {
    this.logger.log(`Received Shopify webhook: ${topic}`);

    try {
      // Verify webhook signature (simplified for MVP)
      // In production, implement proper HMAC verification

      // Only process fulfillment events
      if (topic !== 'orders/fulfilled' && body.fulfillment_status !== 'fulfilled') {
        return { status: 'ignored', reason: 'Not a fulfillment event' };
      }

      // Extract customer data
      const orderData = {
        orderId: body.order_number?.toString() || body.id?.toString(),
        customerName: `${body.customer?.first_name || ''} ${body.customer?.last_name || ''}`.trim(),
        customerEmail: body.customer?.email || '',
        customerPhone: body.customer?.phone || body.shipping_address?.phone || '',
        city: body.shipping_address?.city,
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
        `Error processing Shopify webhook: ${error.message}`,
        error.stack,
      );
      return { status: 'error', message: error.message };
    }
  }
}