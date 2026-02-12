import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Enable CORS
  app.enableCors({
    origin: process.env.APP_ORIGIN || '*',
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('WhatsApp Review Bot API')
    .setDescription(
      'Production-ready backend service for WhatsApp-based review collection with AI-powered natural language processing and Kiyoh API integration',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'API Key',
        name: 'Authorization',
        description: 'Enter your API key',
        in: 'header',
      },
      'bearer',
    )
    .addTag('Health', 'Health check and service info endpoints')
    .addTag('Portal API - Invites', 'Endpoints for sending review invites')
    .addTag('Portal API - Clients', 'Client management endpoints')
    .addTag('WhatsApp Webhooks', 'WhatsApp Cloud API webhook handlers')
    .addTag('Plugin Webhooks - Shopify', 'Shopify integration webhooks')
    .addTag('Plugin Webhooks - WooCommerce', 'WooCommerce integration webhooks')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  
  // Prevent caching of Swagger docs
  app.use('/api-docs', (req: any, res: any, next: any) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    next();
  });
  
  SwaggerModule.setup('api-docs', app, document, {
    customSiteTitle: 'WhatsApp Review Bot API',
    customCss: `
      .swagger-ui .topbar { display: none; }
      .swagger-ui .info { margin: 30px 0; }
      .swagger-ui .info .title { font-size: 32px; color: #1a1a1a; }
      .swagger-ui .info .description { font-size: 14px; color: #555; margin-top: 10px; }
      .swagger-ui .scheme-container { background: #fafafa; padding: 15px; border-radius: 4px; }
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
    `,
    customfavIcon: 'https://cdn-icons-png.flaticon.com/512/733/733585.png',
  });

  const port = process.env.PORT || 3000;
  await app.listen(port);

  logger.log(`🚀 Application is running on: http://localhost:${port}`);
  logger.log(`📚 API Documentation: http://localhost:${port}/api-docs`);
  logger.log(`💚 Health Check: http://localhost:${port}/health`);
}

bootstrap();