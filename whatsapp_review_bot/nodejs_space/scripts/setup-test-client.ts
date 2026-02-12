import { PrismaClient } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

// Encryption setup (must match what's in .env)
const ENCRYPTION_KEY = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2';
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;

function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = crypto.pbkdf2Sync(ENCRYPTION_KEY, salt, 100000, 32, 'sha512');
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();
  
  return salt.toString('hex') + ':' + iv.toString('hex') + ':' + encrypted + ':' + tag.toString('hex');
}

async function setupTestClient() {
  console.log('🚀 Setting up test client with Kiyoh credentials...');

  try {
    // Kiyoh credentials from user
    const kiyohLocationId = '1080586';
    const kiyohApiToken = 'e4fb6de9-2b55-4df0-8c15-3d2fdd5c6a8b';
    const companyName = 'Kiyoh Avis (Test Client)';

    // Check if client already exists
    let client = await prisma.client.findFirst({
      where: {
        name: companyName,
      },
    });

    if (client) {
      console.log('✅ Client already exists:', client.id);
    } else {
      // Create client
      client = await prisma.client.create({
        data: {
          name: companyName,
          slug: 'kiyoh-avis-test',
          status: 'active',
        },
      });
      console.log('✅ Created client:', client.id);
    }

    // Check if Kiyoh credentials already exist
    let kiyohCreds = await prisma.clientKiyohCredential.findFirst({
      where: { 
        clientId: client.id,
        locationId: kiyohLocationId,
      },
    });

    if (kiyohCreds) {
      console.log('⚠️  Kiyoh credentials already exist, updating...');
      kiyohCreds = await prisma.clientKiyohCredential.update({
        where: { id: kiyohCreds.id },
        data: {
          platform: 'kiyoh',
          locationId: kiyohLocationId,
          apiTokenEncrypted: Buffer.from(encrypt(kiyohApiToken)),
          tenantId: 98, // Kiyoh tenant ID
          isActive: true,
        },
      });
    } else {
      kiyohCreds = await prisma.clientKiyohCredential.create({
        data: {
          clientId: client.id,
          platform: 'kiyoh',
          locationId: kiyohLocationId,
          apiTokenEncrypted: Buffer.from(encrypt(kiyohApiToken)),
          tenantId: 98, // Kiyoh tenant ID
          isActive: true,
        },
      });
    }
    console.log('✅ Kiyoh credentials configured');

    // Check if settings already exist
    let settings = await prisma.clientSettings.findUnique({
      where: { clientId: client.id },
    });

    if (!settings) {
      settings = await prisma.clientSettings.create({
        data: {
          clientId: client.id,
          reviewDelayDays: 3, // 3 days after order
          sendConfirmation: false,
          defaultLanguage: 'fr',
          greetingTemplate: 'Bonjour! Merci pour votre commande. Nous aimerions connaître votre avis.',
        },
      });
      console.log('✅ Client settings created');
    }

    console.log('\n🎉 Test client setup complete!');
    console.log('\n📋 Client Details:');
    console.log(`   ID: ${client.id}`);
    console.log(`   Name: ${client.name}`);
    console.log(`   Kiyoh Location ID: ${kiyohLocationId}`);
    console.log(`   Kiyoh Platform: KIYOH`);
    console.log('\n🔑 API Authentication:');
    console.log('   Master API Key: dev-master-key-12345');
    console.log('\n📱 Test Message Endpoint:');
    console.log(`   curl -X POST http://localhost:3000/api/invites/send \\`);
    console.log(`     -H "Authorization: Bearer dev-master-key-12345" \\`);
    console.log(`     -H "Content-Type: application/json" \\`);
    console.log(`     -d '{`);
    console.log(`       "clientId": "${client.id}",`);
    console.log(`       "customerName": "Test Customer",`);
    console.log(`       "customerPhone": "+33612345678",`);
    console.log(`       "customerEmail": "test@example.com",`);
    console.log(`       "orderReference": "TEST-001"`);
    console.log(`     }'`);

  } catch (error) {
    console.error('❌ Error setting up test client:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

setupTestClient();
