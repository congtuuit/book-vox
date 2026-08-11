import { NextRequest, NextResponse } from 'next/server';
import { BookService } from '@/lib/books/service';
import { updateBookSchema } from '@/lib/validation/schemas';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId } = await params;
    const book = await BookService.getBookById(userId, bookId);

    if (!book) {
      return NextResponse.json(
        { success: false, error: 'Book not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: book });
  } catch (error) {
    logger.error('Failed to get book', error, 'API:Books');
    return NextResponse.json(
      { success: false, error: 'Failed to load book' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId } = await params;
    const body = await request.json();
    const data = updateBookSchema.parse(body);

    const book = await BookService.updateBook(userId, bookId, data);

    if (!book) {
      return NextResponse.json(
        { success: false, error: 'Book not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: book });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Invalid input', details: error },
        { status: 400 }
      );
    }
    logger.error('Failed to update book', error, 'API:Books');
    return NextResponse.json(
      { success: false, error: 'Failed to update book' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ bookId: string }> }
) {
  try {
    const userId = getCurrentUserId();
    const { bookId } = await params;
    const deleted = await BookService.deleteBook(userId, bookId);

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Book not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: 'Book deleted' });
  } catch (error) {
    logger.error('Failed to delete book', error, 'API:Books');
    return NextResponse.json(
      { success: false, error: 'Failed to delete book' },
      { status: 500 }
    );
  }
}
