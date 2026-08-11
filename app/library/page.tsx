'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Plus, Grid3x3, List } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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

type ViewMode = 'grid' | 'list';

export default function LibraryPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  useEffect(() => {
    async function loadBooks() {
      try {
        setLoading(true);
        const params = new URLSearchParams({ limit: '50' });
        if (search) params.append('q', search);
        if (statusFilter !== 'all') params.append('status', statusFilter);

        const res = await fetch(`/api/books?${params}`);
        if (res.ok) {
          const data = await res.json();
          setBooks(data.data?.items || []);
        }
      } catch (error) {
        console.error('Failed to load books:', error);
      } finally {
        setLoading(false);
      }
    }

    const debounce = setTimeout(loadBooks, 300);
    return () => clearTimeout(debounce);
  }, [search, statusFilter]);

  return (
    <div className="container max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Library</h1>
          <p className="text-muted-foreground mt-1">
            {books.length} book{books.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Link href="/scan" className={buttonVariants({ variant: 'default' })}>
          <Plus className="mr-2 h-4 w-4" />
          Add Book
        </Link>
      </div>

      {/* Filters and View Toggle */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search books..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Status Filter */}
        <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val || 'all')}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="DRAFT">Draft</SelectItem>
            <SelectItem value="PROCESSING">Processing</SelectItem>
            <SelectItem value="READY">Ready</SelectItem>
            <SelectItem value="ARCHIVED">Archived</SelectItem>
          </SelectContent>
        </Select>

        {/* View Mode Toggle */}
        <div className="flex border rounded-lg p-1 bg-muted/50">
          <Button
            size="sm"
            variant={viewMode === 'grid' ? 'default' : 'ghost'}
            onClick={() => setViewMode('grid')}
            className="px-3"
          >
            <Grid3x3 className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'list' ? 'default' : 'ghost'}
            onClick={() => setViewMode('list')}
            className="px-3"
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Books Grid/List */}
      {loading ? (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4'
              : 'space-y-4'
          }
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="aspect-[2/3] w-full rounded-lg" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
          <div className="rounded-full bg-muted p-6 mb-6">
            <Search className="h-12 w-12 text-muted-foreground" />
          </div>
          <h3 className="text-xl font-semibold mb-2">
            {search || statusFilter !== 'all' ? 'No books found' : 'Your library is empty'}
          </h3>
          <p className="text-muted-foreground mb-6 max-w-md">
            {search || statusFilter !== 'all'
              ? 'Try adjusting your search or filters'
              : 'Start building your audiobook collection by scanning your first book'}
          </p>
          {!search && statusFilter === 'all' && (
            <Link href="/scan" className={buttonVariants()}>
              <Plus className="mr-2 h-4 w-4" />
              Add Your First Book
            </Link>
          )}
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4'
              : 'space-y-2'
          }
        >
          {books.map((book) => (
            <BookCard
              key={book._id}
              id={book._id}
              title={book.title}
              author={book.author}
              language={book.language}
              status={book.status}
              totalChapters={book.totalChapters}
              variant={viewMode}
            />
          ))}
        </div>
      )}
    </div>
  );
}
