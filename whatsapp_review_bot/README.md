# WhatsApp Review Bot Backend Service

🚀 **Production-ready NestJS/TypeScript backend for AI-powered WhatsApp review collection**

## Overview

This service enables businesses to collect customer reviews via WhatsApp by:
- Sending automated review requests after order fulfillment
- Using AI/LLM to extract structured data from natural language responses
- Submitting reviews programmatically to Kiyoh/Klantenvertellen API
- Supporting multiple clients with isolated configurations

## Architecture Highlights

- **Multi-client support**: Isolated credentials and settings per client
- **WhatsApp Cloud API integration**: Receive/send messages via webhooks
- **AI-powered NLP**: Extract rating, review text, and recommendation from customer responses
- **Kiyoh API integration**: Fetch questionnaire structure and submit reviews
- **Conversation state machine**: Track customer conversations and review status
- **Plugin webhooks**: Shopify, WooCommerce, and custom integrations
- **Fallback flow**: Generate invite links when API submission fails

## Technology Stack

- **Framework**: NestJS (TypeScript)
- **Database**: PostgreSQL with Prisma ORM
- **AI/LLM**: Abacus AI RouteLLM API
- **Message Queuing**: BullMQ with Redis (ready for implementation)
- **API Documentation**: Swagger/OpenAPI

## Database Schema

The service includes a comprehensive multi-tenant schema with:
- `clients` - Business accounts using the service
- `client_kiyoh_credentials` - Encrypted Kiyoh API credentials
- `client_whatsapp_config` - WhatsApp Business API configuration
- `client_settings` - Branding, templates, and behavior settings
- `customers` - Customer records per client
- `review_invites` - Review invitation tracking
- `conversation_states` - Conversation state machine
- `message_logs` - Audit trail of all messages
- `questionnaire_cache` - Cached Kiyoh questionnaire structures
- `review_submissions` - Review submission records
- `plugin_integrations` - Third-party plugin configurations

## API Endpoints

### Portal API - Client Management
- `POST /api/clients` - Create a new client
- `GET /api/clients/:id` - Get client details
- `GET /api/clients/:id/stats` - Get review statistics

### Portal API - Review Invites
- `POST /api/invites/send` - Send single review invite
- `POST /api/invites/bulk` - Send bulk invites
- `GET /api/invites/:id/status` - Check invite status

### WhatsApp Webhooks
- `GET /webhooks/whatsapp` - Verify webhook
- `POST /webhooks/whatsapp` - Receive WhatsApp events

### Plugin Webhooks
- `POST /api/webhooks/shopify/:clientId` - Shopify order fulfillment
- `POST /api/webhooks/woocommerce/:clientId` - WooCommerce order completion

### Health & Info
- `GET /` - Service info
- `GET /health` - Health check with database status

## Environment Variables

Required environment variables (see `.env.example`):

```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/db

# Encryption (generate with: openssl rand -hex 32)
ENCRYPTION_KEY=your_32_byte_hex_key

# API Authentication
MASTER_API_KEY=your_master_api_key

# WhatsApp Cloud API
WHATSAPP_VERIFY_TOKEN=your_verify_token

# LLM API (Abacus AI)
ABACUSAI_API_KEY=your_api_key

# Application
PORT=3000
APP_ORIGIN=http://localhost:3000/
```

## Setup Instructions

### 1. Install Dependencies

```bash
cd nodejs_space
yarn install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your credentials
```

### 3. Initialize Database

```bash
yarn prisma generate
yarn prisma db push
yarn prisma db seed  # Optional: seed demo data
```

### 4. Start Development Server

```bash
yarn start:dev
```

The service will start on `http://localhost:3000`

### 5. View API Documentation

Open `http://localhost:3000/api-docs` to view the Swagger documentation.

## Client Onboarding Flow

### Step 1: Create Client

```bash
curl -X POST http://localhost:3000/api/clients \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Business",
    "slug": "my-business",
    "kiyohCredentials": {
      "platform": "kiyoh",
      "locationId": "your-location-id",
      "apiToken": "your-kiyoh-api-token",
      "tenantId": 98
    },
    "whatsappConfig": {
      "wabaId": "your-waba-id",
      "phoneNumberId": "your-phone-number-id",
      "accessToken": "your-whatsapp-access-token",
      "businessPhone": "+31612345678"
    },
    "settings": {
      "companyDisplayName": "My Business Inc",
      "defaultLanguage": "en",
      "reviewDelayDays": 3,
      "autoSubmit": false
    }
  }'
```

### Step 2: Configure WhatsApp Webhook

In the Meta WhatsApp Business dashboard:
1. Set webhook URL: `https://your-domain.com/webhooks/whatsapp`
2. Set verify token: Same as `WHATSAPP_VERIFY_TOKEN` in `.env`
3. Subscribe to `messages` events

### Step 3: Send Test Invite

```bash
curl -X POST http://localhost:3000/api/invites/send \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "client-uuid",
    "customer": {
      "phone": "+31612345678",
      "name": "John Doe",
      "email": "john@example.com",
      "city": "Amsterdam"
    },
    "orderReference": "ORDER-12345",
    "delayMinutes": 0,
    "language": "en"
  }'
```

## Conversation Flow

1. **Greeting Sent**: Customer receives WhatsApp review request
2. **Awaiting Review**: Customer responds with rating/review
3. **Processing**: AI extracts data from natural language
4. **Confirmation**: Customer confirms the extracted data (optional)
5. **Submitting**: Review submitted to Kiyoh API
6. **Completed**: Success message sent OR fallback link provided

## AI Extraction Example

**Customer message:**
```
Great service! 9/10, would definitely buy again!
```

**AI extracted data:**
```json
{
  "rating": 9,
  "ratingConfidence": 0.95,
  "reviewText": "Great service! Would definitely buy again!",
  "oneLiner": "Great service, would buy again",
  "recommendation": true,
  "sentiment": "positive",
  "needsClarification": false
}
```

## Security Features

- **Encrypted credentials**: All API tokens and access tokens are AES-256 encrypted
- **API key authentication**: Bearer token authentication for all Portal API endpoints
- **Webhook verification**: WhatsApp webhook signature verification
- **Phone number hashing**: SHA-256 hashing for fast lookups without exposing raw numbers

## Error Handling

- **Retry logic**: Automatic retry with exponential backoff for API failures
- **Fallback flow**: Generate invite links when API submission fails
- **Comprehensive logging**: All errors logged with stack traces
- **Global exception filter**: Consistent error responses

## Monitoring

- **Health endpoint**: Database connectivity check
- **Structured logging**: Request/response logging with context
- **Message logs**: Audit trail of all WhatsApp messages
- **Review statistics**: Per-client analytics

## Production Deployment

### Prerequisites

1. PostgreSQL database
2. Redis instance (for BullMQ when implemented)
3. WhatsApp Business API account
4. Kiyoh/Klantenvertellen API credentials
5. Abacus AI API key

### Environment Setup

- Set all required environment variables
- Generate strong encryption key: `openssl rand -hex 32`
- Configure `APP_ORIGIN` to match deployed domain
- Enable HTTPS for webhook endpoints

### Scaling Considerations

- **Stateless design**: Service can be horizontally scaled
- **Database connection pooling**: Prisma handles connection pooling
- **Message queuing**: BullMQ ready for async job processing
- **Caching**: Questionnaire cache reduces Kiyoh API calls

## Testing

```bash
# Run unit tests
yarn test

# Run e2e tests
yarn test:e2e

# Check coverage
yarn test:cov
```

## Contributing

This is a production-ready service built for the review dashboard integration.

## API Documentation

Full API documentation is available at `/api-docs` when the service is running.

## Support

For issues or questions, refer to the architectural plan at `/home/ubuntu/whatsapp_bot_plan.md`.

---

**Built with ❤️ using NestJS, Prisma, and AI-powered natural language processing**
