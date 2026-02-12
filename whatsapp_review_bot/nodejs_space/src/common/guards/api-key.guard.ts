import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../database/prisma.service';
import { CryptoService } from '../crypto/crypto.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(ApiKeyGuard.name);

  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const apiKey = this.extractApiKey(request);

    if (!apiKey) {
      this.logger.warn('No API key provided');
      throw new UnauthorizedException('API key is required');
    }

    // For demo/testing: accept a master API key (optional, keep for dev convenience)
    const masterKey = process.env.MASTER_API_KEY;
    if (masterKey && apiKey === masterKey) {
      this.logger.log('Master API key validated');
      return true;
    }

    // Validate against database
    const client = await this.prisma.client.findUnique({
      where: { apiKey },
    });

    if (client) {
      // Attach client to request for use in controllers
      // @ts-ignore
      request.client = client;
      return true;
    }

    this.logger.warn(`Invalid API key: ${apiKey.substring(0, 8)}...`);
    throw new UnauthorizedException('Invalid API key');
  }

  private extractApiKey(request: Request): string | undefined {
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }
    return request.headers['x-api-key'] as string;
  }
}