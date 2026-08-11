'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  FileText,
  Sparkles,
  Save,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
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
  imageStorageKey: string;
  normalizedText?: string;
  ocr: {
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    error?: string;
    provider?: string;
    confidence?: number;
    processedAt?: string;
  };
}

export default function PageEditor({
  params,
}: {
  params: Promise<{ bookId: string; pageId: string }>;
}) {
  const router = useRouter();
  const { bookId, pageId } = React.use(params);

  // States
  const [book, setBook] = React.useState<Book | null>(null);
  const [pages, setPages] = React.useState<BookPage[]>([]);
  const [currentPage, setCurrentPage] = React.useState<BookPage | null>(null);
  const [text, setText] = React.useState('');
  const [initialText, setInitialText] = React.useState('');

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [runningOCR, setRunningOCR] = React.useState(false);
  const [zoom, setZoom] = React.useState(100);

  const isDirty = text !== initialText;

  // Load book details and list of pages
  React.useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        // 1. Fetch book details
        const bookRes = await fetch(`/api/books/${bookId}`);
        if (!bookRes.ok) throw new Error('Book not found');
        const bookData = await bookRes.json();
        setBook(bookData.data);

        // 2. Fetch pages to find current page and list for pagination
        const pagesRes = await fetch(`/api/books/${bookId}/pages`);
        if (!pagesRes.ok) throw new Error('Pages not found');
        const pagesData = await pagesRes.json();
        const pagesList = pagesData.data || [];
        setPages(pagesList);

        const foundPage = pagesList.find((p: BookPage) => p._id === pageId);
        if (!foundPage) {
          throw new Error('Page not found in this book');
        }

        setCurrentPage(foundPage);
        const pageText = foundPage.normalizedText || '';
        setText(pageText);
        setInitialText(pageText);
      } catch (err: any) {
        logger.error('Failed to load page data', err, 'PageEditor');
        toast.add({
          title: 'Error loading page',
          description: err?.message || 'Please check your connection and try again.',
          type: 'error',
        });
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [bookId, pageId]);

  // Handle browser tab closing with unsaved changes
  React.useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        return (e.returnValue = 'You have unsaved changes. Are you sure you want to leave?');
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty]);

  // Save text changes
  const handleSave = async () => {
    if (!currentPage) return;
    try {
      setSaving(true);
      const res = await fetch(`/api/books/${bookId}/pages/${pageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ normalizedText: text }),
      });

      if (!res.ok) {
        throw new Error('Failed to save page changes');
      }

      const resData = await res.json();
      setInitialText(text);
      toast.add({
        title: 'Changes saved',
        description: `Page ${currentPage.pageNumber} text updated successfully.`,
        type: 'success',
      });
    } catch (err: any) {
      logger.error('Failed to save page text', err, 'PageEditor');
      toast.add({
        title: 'Save failed',
        description: err?.message || 'Could not save text. Please try again.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  // Trigger OCR extraction
  const handleRunOCR = async () => {
    if (!currentPage) return;
    try {
      setRunningOCR(true);
      toast.add({
        title: 'Starting OCR',
        description: 'Analyzing page image...',
        type: 'loading',
      });

      const res = await fetch(`/api/books/${bookId}/pages/${pageId}/ocr`, {
        method: 'POST',
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete OCR analysis');
      }

      const updatedPage = data.data;
      if (updatedPage.ocr?.status === 'FAILED') {
        throw new Error(updatedPage.ocr.error || 'OCR service processing failed');
      }

      setCurrentPage(updatedPage);
      const ocrText = updatedPage.normalizedText || '';
      setText(ocrText);

      toast.add({
        title: 'OCR completed!',
        description: `Successfully extracted ${ocrText.length} characters.`,
        type: 'success',
      });
    } catch (err: any) {
      logger.error('OCR run failed', err, 'PageEditor');
      toast.add({
        title: 'OCR failed',
        description: err?.message || 'Failed to extract text. Please try again.',
        type: 'error',
      });
    } finally {
      setRunningOCR(false);
    }
  };

  // Zoom helpers
  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 25, 200));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 25, 50));
  const handleResetZoom = () => setZoom(100);

  // Pagination navigation helpers
  const currentPageIdx = pages.findIndex((p) => p._id === pageId);
  const prevPage = currentPageIdx > 0 ? pages[currentPageIdx - 1] : null;
  const nextPage = currentPageIdx < pages.length - 1 ? pages[currentPageIdx + 1] : null;

  const navigateToPage = (targetPageId: string) => {
    if (isDirty) {
      if (!confirm('You have unsaved changes. Discard and navigate?')) {
        return;
      }
    }
    router.push(`/books/${bookId}/pages/${targetPageId}/edit`);
  };

  if (loading) {
    return (
      <div className="container max-w-6xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[70vh]">
          <Skeleton className="h-full w-full rounded-lg" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-[60vh] w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!book || !currentPage) {
    return (
      <div className="container max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-bold">Page Not Found</h2>
        <p className="text-muted-foreground">The page you are trying to edit could not be loaded.</p>
        <Link href={`/books/${bookId}`} className={buttonVariants({ variant: 'default' })}>
          Back to Book
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] lg:h-[calc(100vh-3rem)]">
      {/* Top navbar */}
      <header className="border-b bg-background px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (isDirty) {
                if (!confirm('You have unsaved changes. Leave anyway?')) return;
              }
              router.push(`/books/${bookId}`);
            }}
            className="h-8 p-1 sm:px-2 gap-1"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back</span>
          </Button>
          <div className="border-l pl-3">
            <h1 className="font-semibold text-sm line-clamp-1 max-w-[200px] sm:max-w-xs md:max-w-md">
              {book.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              Page {currentPage.pageNumber} of {pages.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isDirty && (
            <Badge variant="outline" className="text-amber-600 border-amber-300 gap-1 bg-amber-50 dark:bg-amber-950/20">
              <AlertCircle className="h-3 w-3" />
              Unsaved
            </Badge>
          )}
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || !isDirty}
            className="h-8 gap-1.5"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </Button>
        </div>
      </header>

      {/* Main split-screen area */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {/* Desktop Split Screen */}
        <div className="hidden lg:grid lg:grid-cols-2 h-full">
          {/* Left panel: Image viewer */}
          <div className="flex flex-col border-r bg-muted/40 min-h-0">
            {/* Image viewer controls */}
            <div className="bg-background border-b px-4 py-2 flex items-center justify-between shrink-0">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5" />
                Page Image Source
              </span>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon-sm" onClick={handleZoomOut} disabled={zoom <= 50}>
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <span className="text-xs font-mono w-10 text-center">{zoom}%</span>
                <Button variant="ghost" size="icon-sm" onClick={handleZoomIn} disabled={zoom >= 200}>
                  <ZoomIn className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon-sm" onClick={handleResetZoom} title="Reset zoom">
                  <Maximize2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            {/* Scrollable image area */}
            <div className="flex-1 overflow-auto p-6 flex items-center justify-center min-h-0">
              <div
                style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'center center' }}
                className="transition-transform duration-200 shadow-lg border rounded bg-background max-h-[85%] max-w-[85%] relative aspect-[2/3] overflow-hidden"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentPage.imageUrl}
                  alt={`Page ${currentPage.pageNumber}`}
                  className="object-contain w-full h-full"
                />
              </div>
            </div>
          </div>

          {/* Right panel: Editor */}
          <div className="flex flex-col min-h-0">
            {/* Editor status and controls */}
            <div className="border-b px-4 py-2 flex items-center justify-between shrink-0 bg-background">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" />
                  Text Editor
                </span>
                <Badge variant={currentPage.ocr?.status === 'COMPLETED' ? 'default' : 'secondary'} className="text-[10px] py-0 px-1.5">
                  OCR: {currentPage.ocr?.status}
                </Badge>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleRunOCR}
                disabled={runningOCR || currentPage.ocr?.status === 'PROCESSING'}
                className="h-8 gap-1 text-xs"
              >
                {runningOCR ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                )}
                Run OCR.space
              </Button>
            </div>

            {/* Textarea area */}
            <div className="flex-1 p-4 min-h-0 flex flex-col">
              <Textarea
                placeholder="No text extracted yet. Click 'Run OCR.space' above to analyze this page image, or type manually here..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="flex-1 resize-none font-sans text-base leading-relaxed p-4 border rounded-md focus-visible:ring-1"
              />
              <div className="mt-2 flex justify-between items-center text-[10px] text-muted-foreground px-1">
                <span>{text.length} characters</span>
                {currentPage.ocr?.confidence && (
                  <span>OCR Confidence: {currentPage.ocr.confidence}%</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Tabbed Screen */}
        <div className="lg:hidden h-full flex flex-col min-h-0">
          <Tabs defaultValue="text" className="flex-1 flex flex-col min-h-0">
            <div className="border-b bg-background shrink-0 px-4 flex justify-between items-center">
              <TabsList className="h-10 bg-transparent border-b-0 p-0 flex gap-4">
                <TabsTrigger
                  value="image"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-2 pt-3 text-xs"
                >
                  <ImageIcon className="h-3.5 w-3.5 mr-1" />
                  Page Image
                </TabsTrigger>
                <TabsTrigger
                  value="text"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-2 pt-3 text-xs"
                >
                  <FileText className="h-3.5 w-3.5 mr-1" />
                  Editor
                </TabsTrigger>
              </TabsList>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleRunOCR}
                disabled={runningOCR || currentPage.ocr?.status === 'PROCESSING'}
                className="h-8 gap-1 text-[11px] px-2 text-primary"
              >
                {runningOCR ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Run OCR
              </Button>
            </div>

            <TabsContent value="image" className="flex-1 overflow-auto bg-muted/40 p-4 m-0 flex items-center justify-center">
              <div className="relative shadow-md border rounded bg-background w-full max-w-[320px] aspect-[2/3] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentPage.imageUrl}
                  alt={`Page ${currentPage.pageNumber}`}
                  className="object-contain w-full h-full"
                />
              </div>
            </TabsContent>

            <TabsContent value="text" className="flex-1 p-3 m-0 flex flex-col min-h-0">
              <Textarea
                placeholder="No text extracted. Run OCR above or type here..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="flex-1 resize-none font-sans text-sm leading-relaxed p-3 border rounded-md"
              />
              <div className="mt-2 flex justify-between items-center text-[10px] text-muted-foreground px-1">
                <span>{text.length} characters</span>
                <span>OCR Status: {currentPage.ocr?.status}</span>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Pagination Footer / Sticky controls */}
      <footer className="border-t bg-background px-4 py-3 flex justify-between items-center shrink-0">
        <Button
          variant="outline"
          size="sm"
          disabled={!prevPage}
          onClick={() => prevPage && navigateToPage(prevPage._id)}
          className="h-9 text-xs gap-1"
        >
          <ChevronLeft className="h-4 w-4" />
          Prev Page
        </Button>

        <span className="text-xs text-muted-foreground font-medium font-mono">
          Page {currentPage.pageNumber} / {pages.length}
        </span>

        <Button
          variant="outline"
          size="sm"
          disabled={!nextPage}
          onClick={() => nextPage && navigateToPage(nextPage._id)}
          className="h-9 text-xs gap-1"
        >
          Next Page
          <ChevronRight className="h-4 w-4" />
        </Button>
      </footer>
    </div>
  );
}
