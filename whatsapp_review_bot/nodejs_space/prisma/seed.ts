import { PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';

const prisma = new PrismaClient();

function encrypt(text: string): Buffer {
  // Simple encryption for demo (use proper encryption in production)
  return Buffer.from(text, 'utf8');
}

function hashPhone(phoneNumber: string): string {
  return createHash('sha256').update(phoneNumber).digest('hex');
}

async function main() {
  console.log('🌱 Seeding database...');

  // Create a demo client
  const client = await prisma.client.upsert({
    where: { slug: 'demo-company' },
    update: {},
    create: {
      name: 'Demo Company',
      slug: 'demo-company',
      status: 'active',
      kiyohCredentials: {
        create: {
          platform: 'kiyoh',
          locationId: 'demo-location-123',
          apiTokenEncrypted: encrypt('demo-api-token'),
          tenantId: 98,
          isActive: true,
        },
      },
      settings: {
        create: {
          companyDisplayName: 'Demo Company Inc',
          defaultLanguage: 'en',
          reviewDelayDays: 0,
          autoSubmit: false,
          useAiExtraction: true,
          sendConfirmation: true,
          enableFallbackLink: true,
          greetingTemplate:
            'Hi {{name}}! 👋\n\nThank you for your recent purchase from Demo Company.\n\nWe\'d love to hear about your experience! Could you share:\n• A rating from 1-10\n• A brief comment about your experience\n\nJust reply to this message with your feedback. It only takes a minute! ⭐',
        },
      },
    },
  });

  console.log(`✅ Created client: ${client.name} (${client.id})`);

  // Create a demo customer
  const customer = await prisma.customer.upsert({
    where: {
      clientId_phoneHash: {
        clientId: client.id,
        phoneHash: hashPhone('+31612345678'),
      },
    },
    update: {},
    create: {
      clientId: client.id,
      phoneNumber: '+31612345678',
      phoneHash: hashPhone('+31612345678'),
      name: 'John Doe',
      email: 'john.doe@example.com',
      city: 'Amsterdam',
    },
  });

  console.log(`✅ Created customer: ${customer.name} (${customer.phoneNumber})`);

  console.log('\n🎉 Seeding completed!');
  console.log(`\n📝 Test Client ID: ${client.id}`);
  console.log(`📝 Test Customer Phone: ${customer.phoneNumber}`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
