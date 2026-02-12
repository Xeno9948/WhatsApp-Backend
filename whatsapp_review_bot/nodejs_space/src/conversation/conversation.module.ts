import { Module, forwardRef } from '@nestjs/common';
import { ConversationService } from './conversation.service';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { LlmModule } from '../llm/llm.module';
import { KiyohModule } from '../kiyoh/kiyoh.module';

@Module({
  imports: [
    forwardRef(() => WhatsAppModule),
    LlmModule,
    KiyohModule,
  ],
  providers: [ConversationService],
  exports: [ConversationService],
})
export class ConversationModule {}