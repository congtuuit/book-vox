'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Book as BookIcon, Play, Edit, Plus, RefreshCw, ChevronLeft, Headphones, BookOpen } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface Book {
  _id: string;
  title: string;
  author?: string;
  description?: string;
  language: 'en' | 'vi';
  status: 'DRAFT' | 'PROCESSING' | 'READY' | 'ARCHIVED';
  totalChapters: number;
}

interface Chapter {
  _id: string;
  title: string;
  chapterNumber: number;
  audio: {
    status: 'NONE' | 'GENERATING' | 'READY' | 'FAILED';
    duration?: number;
  };
}

export default function BookDetailPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = React.use(params);
  const router = useRouter();

  const [book, setBook] = React.useState<Book | null>(null);
  const [chapters, setChapters] = React.useState<Chapter[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        // Fetch book info
        const bookRes = await fetch(`/api/books/${bookId}`);
        if (!bookRes.ok) throw new Error('Book not found');
        const bookData = await bookRes.json();
        setBook(bookData.data);

        // Fetch chapters
        const chaptersRes = await fetch(`/api/chapters?bookId=${bookId}`);
        if (chaptersRes.ok) {
          const chaptersData = await chaptersRes.json();
          setChapters(chaptersData.data || []);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load book details');
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [bookId]);

  if (loading) {
    return (
      <div className="container max-w-4xl mx-auto px-4 py-6 space-y-6">
        <Skeleton className="h-6 w-24" />
        <div className="flex flex-col md:flex-row gap-6">
          <Skeleton className="w-full md:w-1/3 aspect-[2/3] rounded-lg" />
          <div className="flex-1 space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="container max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-bold">Error Loading Book</h2>
        <p className="text-muted-foreground">{error || 'Book not found'}</p>
        <Link href="/library" className={buttonVariants({ variant: 'default' })}>
          Back to Library
        </Link>
      </div>
    );
  }

  const hasAudioChapters = chapters.some((c) => c.audio.status === 'READY');

  return (
    <div className="container max-w-4xl mx-auto px-4 py-6 space-y-6 pb-24">
      {/* Back link */}
      <Link
        href="/library"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to Library
      </Link>

      {/* Book Detail Panel */}
      <div className="flex flex-col md:flex-row gap-6">
        {/* Cover */}
        <div className="w-full md:w-1/3 max-w-[280px] mx-auto md:mx-0 aspect-[2/3] bg-muted relative rounded-lg overflow-hidden border shadow">
          {/* Cover image will be rendered here */}
          <div className="flex h-full items-center justify-center">
            <BookIcon className="h-24 w-24 text-muted-foreground" />
          </div>
        </div>

        {/* Info */}
        <div className="flex-1 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline">
                {book.language === 'en' ? 'English' : 'Tiếng Việt'}
              </Badge>
              <Badge>{book.status}</Badge>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{book.title}</h1>
            {book.author && <p className="text-lg text-muted-foreground">by {book.author}</p>}
            {book.description && (
              <p className="text-muted-foreground text-sm line-clamp-4 pt-2">
                {book.description}
              </p>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3 pt-4">
            <Button
              className="flex-1 sm:flex-initial"
              disabled={!hasAudioChapters}
              onClick={() => {
                // Find first ready chapter and play
                const firstReady = chapters.find((c) => c.audio.status === 'READY');
                if (firstReady) {
                  router.push(`/player?bookId=${book._id}&chapterId=${firstReady._id}`);
                }
              }}
            >
              <Play className="mr-2 h-4 w-4 fill-current" />
              Listen Now
            </Button>

            <Button
              variant="secondary"
              className="flex-1 sm:flex-initial"
              disabled={chapters.length === 0}
              onClick={() => {
                const firstChapter = chapters[0];
                if (firstChapter) {
                  router.push(`/books/${book._id}/read?chapterId=${firstChapter._id}`);
                }
              }}
            >
              <BookOpen className="mr-2 h-4 w-4" />
              Read Now
            </Button>

            <Link href={`/books/${book._id}/edit`} className={buttonVariants({ variant: 'outline' })}>
              <Edit className="mr-2 h-4 w-4" />
              Edit Details
            </Link>

            <Link href={`/scan?bookId=${book._id}`} className={buttonVariants({ variant: 'outline' })}>
              <Plus className="mr-2 h-4 w-4" />
              Scan Pages
            </Link>
          </div>
        </div>
      </div>

      {/* Chapters list */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Chapters</h2>
          <Link
            href={`/scan?bookId=${book._id}&tab=chapters`}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Chapter
          </Link>
        </div>

        {chapters.length === 0 ? (
          <div className="text-center py-12 border border-dashed rounded-lg">
            <Headphones className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-semibold mb-1">No chapters created</h3>
            <p className="text-muted-foreground text-sm mb-4">
              Scanned pages can be organized into chapters to generate audio.
            </p>
            <Link href={`/scan?bookId=${book._id}`} className={buttonVariants({ size: 'sm' })}>
              Organize Scanned Pages
            </Link>
          </div>
        ) : (
          <div className="grid gap-3">
            {chapters.map((chapter) => {
              const hasAudio = chapter.audio.status === 'READY';
              const isGenerating = chapter.audio.status === 'GENERATING';

              return (
                <Card
                  key={chapter._id}
                  className={cn(
                    'transition-all hover:bg-muted/30',
                    hasAudio && 'cursor-pointer hover:border-primary/50'
                  )}
                  onClick={() => {
                    if (hasAudio) {
                      router.push(`/player?bookId=${book._id}&chapterId=${chapter._id}`);
                    }
                  }}
                >
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-sm">
                        Chapter {chapter.chapterNumber}: {chapter.title}
                      </h4>
                      {chapter.audio.duration && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Duration: {Math.floor(chapter.audio.duration / 60)}m {chapter.audio.duration % 60}s
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {isGenerating ? (
                        <Badge variant="outline" className="animate-pulse gap-1">
                          <RefreshCw className="h-3 w-3 animate-spin" />
                          Generating
                        </Badge>
                      ) : hasAudio ? (
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-full">
                          <Play className="h-4 w-4 text-primary fill-current" />
                        </Button>
                      ) : (
                        <Badge variant="secondary">No Audio</Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
