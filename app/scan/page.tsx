'use client';

import { Suspense, useEffect, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  Loader2,
  Sparkles,
  Book as BookIcon,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { logger } from '@/lib/utils/logger';

interface Book {
  _id: string;
  title: string;
  author?: string;
  language: 'en' | 'vi';
  status: string;
}

interface BookPage {
  _id: string;
  pageNumber: number;
  imageUrl: string;
  ocr: {
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REVIEW_REQUIRED';
    error?: string;
  };
}

function ScanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const bookIdParam = searchParams.get('bookId');

  const [books, setBooks] = useState<Book[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string>(bookIdParam || '');
  const [currentBook, setCurrentBook] = useState<Book | null>(null);
  const [pages, setPages] = useState<BookPage[]>([]);

  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadingPages, setLoadingPages] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  // Quick Book Creator states
  const [showCreator, setShowCreator] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newLang, setNewLang] = useState<'en' | 'vi'>('vi');
  const [isPending, startTransition] = useTransition();

  // 1. Fetch available books (draft/processing status first)
  useEffect(() => {
    async function loadBooks() {
      try {
        setLoadingBooks(true);
        const res = await fetch('/api/books?limit=100');
        if (res.ok) {
          const data = await res.json();
          setBooks(data.data?.items || []);
        }
      } catch (err) {
        logger.error('Failed to load books for scanner', err, 'ScanPage');
      } finally {
        setLoadingBooks(false);
      }
    }
    loadBooks();
  }, []);

  // 2. Fetch pages if a book is selected
  useEffect(() => {
    if (!selectedBookId) {
      setCurrentBook(null);
      setPages([]);
      return;
    }

    const book = books.find((b) => b._id === selectedBookId);
    if (book) {
      setCurrentBook(book);
    } else {
      // Fallback if books list hasn't loaded or bookId was provided via query param only
      fetch(`/api/books/${selectedBookId}`)
        .then((res) => res.json())
        .then((resData) => {
          if (resData.success) setCurrentBook(resData.data);
        })
        .catch((err) => logger.error('Failed to fetch selected book details', err, 'ScanPage'));
    }

    async function loadPages() {
      try {
        setLoadingPages(true);
        const res = await fetch(`/api/books/${selectedBookId}/pages`);
        if (res.ok) {
          const data = await res.json();
          setPages(data.data || []);
        }
      } catch (err) {
        logger.error('Failed to load pages for book', err, 'ScanPage');
      } finally {
        setLoadingPages(false);
      }
    }

    loadPages();
  }, [selectedBookId, books]);

  // 3. Quick create book
  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    startTransition(async () => {
      try {
        const res = await fetch('/api/books', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: newTitle,
            author: newAuthor || undefined,
            language: newLang,
          }),
        });

        if (res.ok) {
          const resData = await res.json();
          const createdBook = resData.data;
          setBooks((prev) => [createdBook, ...prev]);
          setSelectedBookId(createdBook._id);
          setShowCreator(false);
          setNewTitle('');
          setNewAuthor('');
        }
      } catch (err) {
        logger.error('Failed to quick create book', err, 'ScanPage');
      }
    });
  };

  // 4. Handle file uploads (multi-file support)
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !selectedBookId) return;

    try {
      setUploading(true);
      const total = files.length;

      for (let i = 0; i < total; i++) {
        const file = files[i];
        setUploadProgress(`Uploading ${i + 1}/${total}: ${file.name}`);

        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch(`/api/books/${selectedBookId}/pages`, {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          throw new Error(`Upload failed for file: ${file.name}`);
        }

        const resData = await res.json();
        // Add new page to state
        setPages((prev) => [...prev, resData.data]);
      }

      setUploadProgress('All uploads completed successfully!');
      setTimeout(() => setUploadProgress(''), 3000);
    } catch (err) {
      logger.error('Failed upload batch', err, 'ScanPage');
      setUploadProgress('Upload failed. Please try again.');
    } finally {
      setUploading(false);
      // Refresh pages to ensure signed URLs and correct sequencing
      const res = await fetch(`/api/books/${selectedBookId}/pages`);
      if (res.ok) {
        const data = await res.json();
        setPages(data.data || []);
      }
    }
  };

  // 5. Delete page
  const handleDeletePage = async (pageId: string) => {
    if (!confirm('Are you sure you want to delete this page?')) return;

    try {
      const res = await fetch(`/api/books/${selectedBookId}/pages/${pageId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        // Optimistically remove from state and re-number
        setPages((prev) =>
          prev
            .filter((p) => p._id !== pageId)
            .map((p, index) => ({ ...p, pageNumber: index + 1 }))
        );
      }
    } catch (err) {
      logger.error('Failed to delete page', err, 'ScanPage');
    }
  };

  // 6. Reorder pages (Move Up / Down)
  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= pages.length) return;

    const newPages = [...pages];
    // Swap items
    const temp = newPages[index];
    newPages[index] = newPages[targetIndex];
    newPages[targetIndex] = temp;

    // Optimistically update local state numbers
    const updatedPages = newPages.map((p, idx) => ({
      ...p,
      pageNumber: idx + 1,
    }));
    setPages(updatedPages);

    try {
      const pageIds = updatedPages.map((p) => p._id);
      const res = await fetch(`/api/books/${selectedBookId}/pages/reorder`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageIds }),
      });

      if (!res.ok) throw new Error('Reorder request failed');
    } catch (err) {
      logger.error('Failed to save reordered page list', err, 'ScanPage');
      // Revert page list if API failed
      const res = await fetch(`/api/books/${selectedBookId}/pages`);
      if (res.ok) {
        const data = await res.json();
        setPages(data.data || []);
      }
    }
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-6 space-y-6 pb-24">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Scan Book Pages</h1>
        <p className="text-muted-foreground">Upload page images or capture them with your mobile camera.</p>
      </div>

      {/* Book Selection Section */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <BookIcon className="h-5 w-5 text-primary" />
            1. Target Book Selection
          </CardTitle>
          <CardDescription>Select which book you are scanning pages into.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!showCreator ? (
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                {loadingBooks ? (
                  <Skeleton className="h-10 w-full" />
                ) : (
                  <Select value={selectedBookId} onValueChange={(val) => setSelectedBookId(val || '')}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a book..." />
                    </SelectTrigger>
                    <SelectContent>
                      {books.map((b) => (
                        <SelectItem key={b._id} value={b._id}>
                          {b.title} {b.author ? `(by ${b.author})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <Button type="button" variant="outline" onClick={() => setShowCreator(true)}>
                <Plus className="mr-2 h-4 w-4" /> New Book
              </Button>
            </div>
          ) : (
            <form onSubmit={handleCreateBook} className="space-y-4 border p-4 rounded-lg bg-muted/40">
              <div className="text-sm font-semibold">Quick Create New Book</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium">Title</label>
                  <Input
                    placeholder="E.g., Dac Nhan Tam"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium">Author</label>
                  <Input
                    placeholder="E.g., Dale Carnegie"
                    value={newAuthor}
                    onChange={(e) => setNewAuthor(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-between items-center pt-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium block">Language</label>
                  <Select value={newLang} onValueChange={(val) => setNewLang(val as 'en' | 'vi')}>
                    <SelectTrigger className="w-[120px] h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="vi">Tiếng Việt</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" type="button" variant="ghost" onClick={() => setShowCreator(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" type="submit" disabled={isPending}>
                    {isPending ? 'Creating...' : 'Create & Select'}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Upload trigger — active only if book is selected */}
      {selectedBookId && currentBook && (
        <>
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Upload className="h-5 w-5 text-primary" />
                2. Capture or Upload Pages
              </CardTitle>
              <CardDescription>
                Add pages to <span className="font-semibold text-foreground">"{currentBook.title}"</span>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-muted-foreground/30 rounded-lg p-8 text-center bg-muted/20 hover:bg-muted/40 transition relative">
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleUpload}
                  disabled={uploading}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                />
                <Upload className="h-10 w-10 text-muted-foreground mb-3" />
                <span className="font-medium text-sm text-foreground">
                  Tap to scan or select photo library
                </span>
                <span className="text-xs text-muted-foreground mt-1">
                  Supports camera capture and direct image uploads
                </span>
              </div>

              {uploadProgress && (
                <div className="flex items-center gap-2 bg-primary/10 text-primary text-xs p-3 rounded-lg">
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{uploadProgress}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Scanned Pages Preview Grid */}
          <section className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold tracking-tight">Scanned Pages ({pages.length})</h2>
              {pages.length > 0 && (
                <Link
                  href={`/books/${selectedBookId}`}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  View Book Details
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Link>
              )}
            </div>

            {loadingPages ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="aspect-[2/3] w-full rounded-lg" />
                ))}
              </div>
            ) : pages.length === 0 ? (
              <div className="text-center py-16 border rounded-lg bg-muted/10">
                <BookIcon className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <h3 className="font-semibold text-sm mb-1">No pages scanned yet</h3>
                <p className="text-muted-foreground text-xs">
                  Upload some files above to build your page database.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {pages.map((page, idx) => (
                  <Card key={page._id} className="overflow-hidden group flex flex-col justify-between">
                    <div className="aspect-[2/3] bg-muted relative border-b overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={page.imageUrl}
                        alt={`Page ${page.pageNumber}`}
                        className="object-cover w-full h-full"
                      />
                      <Badge className="absolute top-2 left-2 bg-black/60 text-white font-mono text-xs">
                        Page {page.pageNumber}
                      </Badge>
                      <Badge
                        variant={page.ocr.status === 'COMPLETED' ? 'default' : 'secondary'}
                        className="absolute bottom-2 left-2 bg-black/60 text-white font-sans text-[10px]"
                      >
                        OCR: {page.ocr.status}
                      </Badge>
                    </div>

                    <CardFooter className="p-2 bg-muted/30 flex justify-between gap-1">
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, 'up')}
                        >
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0"
                          disabled={idx === pages.length - 1}
                          onClick={() => handleMove(idx, 'down')}
                        >
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeletePage(page._id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function ScanPage() {
  return (
    <Suspense
      fallback={
        <div className="container max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground text-sm">Loading Scanner...</p>
        </div>
      }
    >
      <ScanContent />
    </Suspense>
  );
}
