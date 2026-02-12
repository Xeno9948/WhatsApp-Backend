import { Module } from '@nestjs/common';
import { InvitesController } from './invites.controller';
import { ClientsController } from './clients.controller';
import { GlobalConfigController } from './global-config.controller';
import { InvitesService } from './invites.service';
import { ClientsService } from './clients.service';
import { GlobalConfigService } from './global-config.service';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';

@Module({
  imports: [WhatsAppModule],
  controllers: [InvitesController, ClientsController, GlobalConfigController],
  providers: [InvitesService, ClientsService, GlobalConfigService],
  exports: [InvitesService, ClientsService, GlobalConfigService],
})
export class PortalModule { }