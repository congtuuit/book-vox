import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { seedDemoUser } from '@/lib/db/seed';
import { getStorageProvider } from '@/lib/storage/provider';
import { getOCRProvider } from '@/lib/ocr/provider';

export const dynamic = 'force-dynamic';

export async function GET() {
  const results = {
    mongodb: { success: false, message: '', details: {} as any },
    r2: { success: false, message: '', details: {} as any },
    ocr: { success: false, message: '', details: {} as any },
  };

  // Test MongoDB
  try {
    await connectDB();
    results.mongodb.success = true;
    results.mongodb.message = 'Connected successfully';

    const user = await seedDemoUser();
    results.mongodb.details = {
      demoUser: user.email,
      userId: user._id.toString(),
      name: user.name,
    };
  } catch (error: any) {
    results.mongodb.message = error?.message || 'Unknown error';
    results.mongodb.details = {
      error: error?.stack?.split('\n')[0] || 'No details',
    };
  }

  // Test R2 Storage
  try {
    const storage = getStorageProvider();
    const testKey = 'test/connection-test.txt';
    const testContent = Buffer.from('Hello from BookVox! ' + new Date().toISOString(), 'utf-8');

    // Upload
    await storage.upload({
      key: testKey,
      buffer: testContent,
      contentType: 'text/plain',
    });

    // Check exists
    const exists = await storage.exists(testKey);

    // Get signed URL
    const url = await storage.getSignedUrl(testKey, 60);

    // Delete
    await storage.delete(testKey);

    results.r2.success = true;
    results.r2.message = 'All operations successful';
    results.r2.details = {
      uploaded: true,
      exists: exists,
      signedUrlGenerated: !!url,
      urlPreview: url.substring(0, 80) + '...',
      deleted: true,
      bucket: process.env.R2_BUCKET_NAME,
    };
  } catch (error: any) {
    results.r2.message = error?.message || 'Unknown error';
    results.r2.details = {
      error: error?.stack?.split('\n')[0] || 'No details',
      config: {
        accountId: process.env.R2_ACCOUNT_ID ? '✓ set' : '✗ missing',
        accessKeyId: process.env.R2_ACCESS_KEY_ID ? '✓ set' : '✗ missing',
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ? '✓ set' : '✗ missing',
        bucketName: process.env.R2_BUCKET_NAME || '✗ missing',
      },
    };
  }

  // Test OCR
  try {
    const ocr = getOCRProvider();
    const isAvailable = await ocr.isAvailable();

    results.ocr.success = isAvailable;
    results.ocr.message = isAvailable
      ? 'Provider configured and ready'
      : 'Provider not configured (missing API key)';
    results.ocr.details = {
      provider: ocr.getName(),
      available: isAvailable,
      apiKey: process.env.OCR_SPACE_API_KEY ? '✓ set' : '✗ missing',
      endpoint: process.env.OCR_SPACE_ENDPOINT || 'default',
      note: 'Full OCR test requires actual image upload via scanner',
    };
  } catch (error: any) {
    results.ocr.message = error?.message || 'Unknown error';
    results.ocr.details = {
      error: error?.stack?.split('\n')[0] || 'No details',
    };
  }

  const allSuccess = results.mongodb.success && results.r2.success && results.ocr.success;

  return NextResponse.json(
    {
      success: allSuccess,
      timestamp: new Date().toISOString(),
      summary: {
        mongodb: results.mongodb.success ? '✓ Connected' : '✗ Failed',
        r2: results.r2.success ? '✓ Connected' : '✗ Failed',
        ocr: results.ocr.success ? '✓ Ready' : '✗ Not configured',
      },
      results,
    },
    { status: allSuccess ? 200 : 500 }
  );
}
