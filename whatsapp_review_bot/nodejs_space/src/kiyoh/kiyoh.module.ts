import { Module } from '@nestjs/common';
import { KiyohService } from './kiyoh.service';

@Module({
  providers: [KiyohService],
  exports: [KiyohService],
})
export class KiyohModule {}