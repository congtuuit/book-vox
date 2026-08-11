import { NextRequest, NextResponse } from 'next/server';
import { OCRService } from '@/lib/ocr/service';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string; pageId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId, pageId } = await params;

    logger.info(`OCR trigger API requested for book: ${bookId}, page: ${pageId}`, 'API:Pages:OCR');

    const page = await OCRService.processPageOCR(userId, bookId, pageId);

    return NextResponse.json({
      success: true,
      data: page,
    });
  } catch (error: any) {
    logger.error('Failed to trigger OCR', error, 'API:Pages:OCR');

    // Check if error is unauthorized/not found vs internal processing error
    const isClientError = error?.message?.includes('not found') || error?.message?.includes('unauthorized');
    const status = isClientError ? 404 : 500;

    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to process OCR'
      },
      { status }
    );
  }
}
