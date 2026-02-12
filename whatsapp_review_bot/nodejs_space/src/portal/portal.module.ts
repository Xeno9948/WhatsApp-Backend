import { Module } from '@nestjs/common';
import { InvitesController } from './invites.controller';
import { ClientsController } from './clients.controller';
import { InvitesService } from './invites.service';
import { ClientsService } from './clients.service';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';

@Module({
  imports: [WhatsAppModule],
  controllers: [InvitesController, ClientsController],
  providers: [InvitesService, ClientsService],
  exports: [InvitesService, ClientsService],
})
export class PortalModule {}