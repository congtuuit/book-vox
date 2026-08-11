const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { S3Client, PutObjectCommand, DeleteObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');

// 1. Parse .env file
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) {
    console.error('.env file not found!');
    process.exit(1);
  }
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const parts = trimmed.split('=');
    const key = parts[0].trim();
    let val = parts.slice(1).join('=').trim();
    // remove surrounding quotes
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.substring(1, val.length - 1);
    }
    process.env[key] = val;
  });
  console.log('Loaded env variables.');
}

loadEnv();

async function testMongo() {
  console.log('\n--- Testing MongoDB Connection ---');
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('❌ MONGODB_URI is not set in .env');
    return false;
  }
  try {
    console.log(`Connecting to: ${uri.replace(/:([^@]+)@/, ':****@')}`);
    // Use mongoose to connect
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('✅ MongoDB connected successfully!');
    await mongoose.disconnect();
    return true;
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    console.error(err);
    return false;
  }
}

async function testR2() {
  console.log('\n--- Testing Cloudflare R2 Connection ---');
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME || 'first-buket-01';

  if (!accountId || !accessKeyId || !secretAccessKey) {
    console.error('❌ R2 credentials not fully set in .env');
    return false;
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  const testKey = 'test-connection-file.txt';
  const testBody = 'Hello, BookVox connection test!';

  try {
    console.log(`Uploading test file to bucket: ${bucketName}...`);
    await client.send(new PutObjectCommand({
      Bucket: bucketName,
      Key: testKey,
      Body: testBody,
      ContentType: 'text/plain',
    }));
    console.log('✅ Test file uploaded successfully!');

    console.log('Checking if file exists...');
    await client.send(new HeadObjectCommand({
      Bucket: bucketName,
      Key: testKey,
    }));
    console.log('✅ File verified in bucket!');

    console.log('Deleting test file...');
    await client.send(new DeleteObjectCommand({
      Bucket: bucketName,
      Key: testKey,
    }));
    console.log('✅ Test file deleted successfully!');
    return true;
  } catch (err) {
    console.error('❌ Cloudflare R2 connection/operation failed:', err.message);
    console.error(err);
    return false;
  }
}

async function testOCR() {
  console.log('\n--- Testing OCR.space API Connection ---');
  const apiKey = process.env.OCR_SPACE_API_KEY;
  const endpoint = process.env.OCR_SPACE_ENDPOINT || 'https://api.ocr.space/parse/image';

  if (!apiKey) {
    console.error('❌ OCR_SPACE_API_KEY is not set in .env');
    return false;
  }

  try {
    console.log('Sending test base64 image to OCR.space API...');
    const whitePngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAGQAAABkAQMAAABKLAcXAAAABlBMVEUAAAD///+l2Z/dAAAADklEQVR4AWNgGAWjEAgAAAJ0AAG41q8QAAAAAElFTkSuQmCC';
    const base64Data = `data:image/png;base64,${whitePngBase64}`;

    const formData = new FormData();
    formData.append('apikey', apiKey);
    formData.append('language', 'eng');
    formData.append('isOverlayRequired', 'false');
    formData.append('OCREngine', '2');
    formData.append('base64Image', base64Data);

    console.log(`Posting to endpoint: ${endpoint}...`);
    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      console.error(`❌ OCR.space HTTP error: ${response.status} ${response.statusText}`);
      return false;
    }

    const data = await response.json();
    console.log('OCR Response received:', JSON.stringify(data, null, 2));

    if (data.IsErroredOnProcessing) {
      console.error('❌ OCR.space API returned processing error:', data.ErrorMessage);
      return false;
    }

    console.log('✅ OCR.space API connection is working! (Parsing finished successfully)');
    return true;
  } catch (err) {
    console.error('❌ OCR.space API connection failed:', err.message);
    console.error(err);
    return false;
  }
}

async function run() {
  const mongoOk = await testMongo();
  const r2Ok = await testR2();
  const ocrOk = await testOCR();

  console.log('\n=====================================');
  console.log('Connection Test Summary:');
  console.log(`MongoDB:        ${mongoOk ? '✅ SUCCESS' : '❌ FAILED'}`);
  console.log(`Cloudflare R2:  ${r2Ok ? '✅ SUCCESS' : '❌ FAILED'}`);
  console.log(`OCR.space API:  ${ocrOk ? '✅ SUCCESS' : '❌ FAILED'}`);
  console.log('=====================================');
}

run();
