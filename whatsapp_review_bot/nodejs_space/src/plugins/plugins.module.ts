import { Module } from '@nestjs/common';
import { ShopifyWebhookController } from './shopify-webhook.controller';
import { WooCommerceWebhookController } from './woocommerce-webhook.controller';
import { PluginsService } from './plugins.service';
import { PortalModule } from '../portal/portal.module';

@Module({
  imports: [PortalModule],
  controllers: [ShopifyWebhookController, WooCommerceWebhookController],
  providers: [PluginsService],
})
export class PluginsModule {}