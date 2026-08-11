import { NextRequest, NextResponse } from 'next/server';
import { BookService } from '@/lib/books/service';
import { createBookSchema, paginationSchema } from '@/lib/validation/schemas';
import { getCurrentUserId } from '@/lib/auth/demo-user';
import { logger } from '@/lib/utils/logger';

export async function GET(request: NextRequest) {
  try {
    const userId = getCurrentUserId();
    const { searchParams } = new URL(request.url);

    const pagination = paginationSchema.parse({
      page: searchParams.get('page') || '1',
      limit: searchParams.get('limit') || '20',
    });

    const search = searchParams.get('q') || undefined;
    const status = searchParams.get('status') || undefined;

    const result = await BookService.getBooks(userId, {
      search,
      status,
      page: pagination.page,
      limit: pagination.limit,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    logger.error('Failed to list books', error, 'API:Books');
    return NextResponse.json(
      { success: false, error: 'Failed to load books' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = getCurrentUserId();
    const body = await request.json();
    const data = createBookSchema.parse(body);

    const book = await BookService.createBook(userId, data);

    return NextResponse.json({ success: true, data: book }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Invalid input', details: error },
        { status: 400 }
      );
    }
    logger.error('Failed to create book', error, 'API:Books');
    return NextResponse.json(
      { success: false, error: 'Failed to create book' },
      { status: 500 }
    );
  }
}
