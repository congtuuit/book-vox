import { NextRequest, NextResponse } from 'next/server';
import { PageService } from '@/lib/pages/service';
import { updateOCRTextSchema } from '@/lib/validation/schemas';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string; pageId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId, pageId } = await params;
    const body = await request.json();

    const { normalizedText } = updateOCRTextSchema.parse(body);

    const page = await PageService.updatePageText(userId, bookId, pageId, normalizedText);

    if (!page) {
      return NextResponse.json(
        { success: false, error: 'Page not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: page });
  } catch (error: any) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Invalid input', details: error },
        { status: 400 }
      );
    }
    logger.error('Failed to update page text', error, 'API:Pages:PATCH');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update page text' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string; pageId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId, pageId } = await params;

    const success = await PageService.deletePage(userId, bookId, pageId);

    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Page not found or failed to delete' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: 'Page deleted successfully' });
  } catch (error: any) {
    logger.error('Failed to delete page', error, 'API:Pages:DELETE');
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to delete page' },
      { status: 500 }
    );
  }
}
