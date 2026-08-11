import { NextRequest, NextResponse } from 'next/server';
import { PageService } from '@/lib/pages/service';
import { OCRService } from '@/lib/ocr/service';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId } = await params;

    const pages = await PageService.getPagesByBookId(userId, bookId);

    return NextResponse.json({ success: true, data: pages });
  } catch (error: any) {
    logger.error('Failed to get pages', error, 'API:Pages:GET');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load pages' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId } = await params;

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file uploaded' },
        { status: 400 }
      );
    }

    // Convert File to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = file.type || 'image/png';

    const page = await PageService.createPage(userId, bookId, buffer, mimeType);

    // Trigger OCR in the background (no await)
    OCRService.processPageOCR(userId, bookId, page._id.toString()).catch((err) => {
      logger.error(`Background OCR failed for page ${page._id}`, err, 'API:Pages:POST');
    });

    return NextResponse.json({ success: true, data: page }, { status: 201 });
  } catch (error: any) {
    logger.error('Failed to upload page', error, 'API:Pages:POST');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to upload page' },
      { status: 500 }
    );
  }
}
