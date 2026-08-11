'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Library } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { BookCard } from '@/components/books/book-card';

interface Book {
  _id: string;
  title: string;
  author?: string;
  coverStorageKey?: string;
  language: 'en' | 'vi';
  status: 'DRAFT' | 'PROCESSING' | 'READY' | 'ARCHIVED';
  totalChapters: number;
  createdAt: string;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomePage() {
  const [recentBooks, setRecentBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBooks() {
      try {
        const res = await fetch('/api/books?limit=6');
        if (res.ok) {
          const data = await res.json();
          setRecentBooks(data.data?.items || []);
        }
      } catch (error) {
        console.error('Failed to load books:', error);
      } finally {
        setLoading(false);
      }
    }

    loadBooks();
  }, []);

  return (
    <div className="container max-w-6xl mx-auto px-4 py-6 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{getGreeting()}</h1>
        <p className="text-muted-foreground">
          Scan a physical book, run OCR, and generate your personal audiobook.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-3">
        <Link href="/scan" className={buttonVariants({ size: "lg" })}>
          <Plus className="mr-2 h-5 w-5" />
          Create Book
        </Link>
        <Link href="/library" className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Library className="mr-2 h-5 w-5" />
          View Library
        </Link>
      </div>

      {/* Continue Listening Section */}
      {/* TODO: Implement after playback progress is integrated */}

      {/* Recently Added Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold tracking-tight">Recently Added</h2>
          {recentBooks.length > 0 && (
            <Link href="/library" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              View all
            </Link>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="aspect-[2/3] w-full rounded-lg" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : recentBooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center border-2 border-dashed rounded-lg">
            <Library className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No books yet</h3>
            <p className="text-muted-foreground mb-6 max-w-sm">
              Start building your personal audiobook library by scanning your first book.
            </p>
            <Link href="/scan" className={buttonVariants()}>
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Book
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {recentBooks.map((book) => (
              <BookCard
                key={book._id}
                id={book._id}
                title={book.title}
                author={book.author}
                language={book.language}
                status={book.status}
                totalChapters={book.totalChapters}
              />
            ))}
          </div>
        )}
      </section>

      {/* Your Library Preview */}
      {recentBooks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold tracking-tight">Your Library</h2>
            <Link href="/library" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Browse all books
            </Link>
          </div>
          <p className="text-muted-foreground">
            You have {recentBooks.length} book{recentBooks.length !== 1 ? 's' : ''} in your library
          </p>
        </section>
      )}
    </div>
  );
}
