'use client';

import * as React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Settings2,
  Menu,
  BookOpen,
  Loader2,
  Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

// Types matching the schema
interface Book {
  _id: string;
  title: string;
  author?: string;
  description?: string;
  language: 'en' | 'vi';
}

interface Chapter {
  _id: string;
  title: string;
  chapterNumber: number;
  text: string;
}

// Typography state types
type ReaderTheme = 'sepia' | 'eink' | 'night';
type ReaderFont = 'serif' | 'sans';
type ReaderLineHeight = 'normal' | 'relaxed' | 'loose';

// Theme styling configurations
const THEME_STYLES = {
  sepia: {
    bg: 'bg-[#f4ecd8]',
    text: 'text-[#2f2418]',
    border: 'border-[#e4d6b6]/80',
    headerBg: 'bg-[#f4ecd8]/95 backdrop-blur-sm border-[#e4d6b6]/80',
    footerBg: 'bg-[#f4ecd8]/95 border-[#e4d6b6]/80',
    buttonGhost: 'text-[#2f2418] hover:bg-[#e4d6b6] hover:text-[#2f2418]',
    buttonActive: 'bg-[#e4d6b6] text-[#2f2418]',
    buttonPrimary: 'bg-[#2f2418] text-[#f4ecd8] hover:bg-[#3d3020]',
    popoverBg: 'bg-[#f4ecd8] border-[#e4d6b6] text-[#2f2418]',
    badgeBg: 'bg-[#e4d6b6]/50 text-[#2f2418] border-[#e4d6b6]',
    sheetBg: 'bg-[#f4ecd8] text-[#2f2418] border-r-[#e4d6b6]',
  },
  eink: {
    bg: 'bg-[#ffffff]',
    text: 'text-[#111111]',
    border: 'border-[#e5e7eb]',
    headerBg: 'bg-[#ffffff]/95 backdrop-blur-sm border-[#e5e7eb]',
    footerBg: 'bg-[#ffffff]/95 border-[#e5e7eb]',
    buttonGhost: 'text-[#111111] hover:bg-[#f3f4f6] hover:text-[#111111]',
    buttonActive: 'bg-[#e5e7eb] text-[#111111]',
    buttonPrimary: 'bg-[#111111] text-[#ffffff] hover:bg-[#222222]',
    popoverBg: 'bg-[#ffffff] border-[#e5e7eb] text-[#111111]',
    badgeBg: 'bg-[#f3f4f6] text-[#111111] border-[#e5e7eb]',
    sheetBg: 'bg-[#ffffff] text-[#111111] border-r-[#e5e7eb]',
  },
  night: {
    bg: 'bg-[#121212]',
    text: 'text-[#e0e0e0]',
    border: 'border-[#262626]',
    headerBg: 'bg-[#121212]/95 backdrop-blur-sm border-[#262626]',
    footerBg: 'bg-[#121212]/95 border-[#262626]',
    buttonGhost: 'text-[#e0e0e0] hover:bg-[#1a1a1a] hover:text-[#e0e0e0]',
    buttonActive: 'bg-[#262626] text-[#e0e0e0]',
    buttonPrimary: 'bg-[#e0e0e0] text-[#121212] hover:bg-[#ffffff]',
    popoverBg: 'bg-[#121212] border-[#262626] text-[#e0e0e0]',
    badgeBg: 'bg-[#1a1a1a] text-[#e0e0e0] border-[#262626]',
    sheetBg: 'bg-[#121212] text-[#e0e0e0] border-r-[#262626]',
  },
};

const FONT_CLASSES = {
  serif: 'font-serif Georgia, Cambria, "Times New Roman", Times, serif',
  sans: 'font-sans system-ui, -apple-system, sans-serif',
};

const FONT_SIZE_CLASSES = {
  1: 'text-sm sm:text-sm', // 14px
  2: 'text-base sm:text-base', // 16px
  3: 'text-lg sm:text-lg', // 18px
  4: 'text-xl sm:text-xl', // 20px
  5: 'text-2xl sm:text-2xl', // 24px
  6: 'text-3xl sm:text-3xl', // 30px
};

const LINE_HEIGHT_CLASSES = {
  normal: 'leading-normal',
  relaxed: 'leading-relaxed',
  loose: 'leading-loose',
};

function ReaderContent({ bookId }: { bookId: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [activeChapterId, setActiveChapterId] = React.useState<string | null>(null);

  // Preference states
  const [theme, setTheme] = React.useState<ReaderTheme>('sepia');
  const [fontFamily, setFontFamily] = React.useState<ReaderFont>('serif');
  const [fontSize, setFontSize] = React.useState<number>(3); // Default to Level 3 (18px)
  const [lineHeight, setLineHeight] = React.useState<ReaderLineHeight>('relaxed');
  const [isTocOpen, setIsTocOpen] = React.useState<boolean>(false);

  // Load preferences from localStorage on mount
  React.useEffect(() => {
    try {
      const storedTheme = localStorage.getItem('book-vox-reader-theme') as ReaderTheme;
      if (storedTheme && ['sepia', 'eink', 'night'].includes(storedTheme)) {
        setTheme(storedTheme);
      }

      const storedFont = localStorage.getItem('book-vox-reader-font') as ReaderFont;
      if (storedFont && ['serif', 'sans'].includes(storedFont)) {
        setFontFamily(storedFont);
      }

      const storedFontSize = localStorage.getItem('book-vox-reader-font-size');
      if (storedFontSize) {
        const size = parseInt(storedFontSize, 10);
        if (size >= 1 && size <= 6) setFontSize(size);
      }

      const storedLineHeight = localStorage.getItem('book-vox-reader-line-height') as ReaderLineHeight;
      if (storedLineHeight && ['normal', 'relaxed', 'loose'].includes(storedLineHeight)) {
        setLineHeight(storedLineHeight);
      }
    } catch (e) {
      console.error('Error loading settings from localStorage', e);
    }
  }, []);

  // Sync preference changes to localStorage
  const updateTheme = (newTheme: ReaderTheme) => {
    setTheme(newTheme);
    localStorage.setItem('book-vox-reader-theme', newTheme);
  };

  const updateFontFamily = (newFont: ReaderFont) => {
    setFontFamily(newFont);
    localStorage.setItem('book-vox-reader-font', newFont);
  };

  const updateFontSize = (newSize: number) => {
    if (newSize >= 1 && newSize <= 6) {
      setFontSize(newSize);
      localStorage.setItem('book-vox-reader-font-size', String(newSize));
    }
  };

  const updateLineHeight = (newLineHeight: ReaderLineHeight) => {
    setLineHeight(newLineHeight);
    localStorage.setItem('book-vox-reader-line-height', newLineHeight);
  };

  // Queries
  const { data: book, isLoading: isBookLoading } = useQuery<Book>({
    queryKey: ['book', bookId],
    queryFn: async () => {
      const res = await fetch(`/api/books/${bookId}`);
      if (!res.ok) throw new Error('Failed to load book info');
      const data = await res.json();
      return data.data;
    },
  });

  const { data: chapters = [], isLoading: isChaptersLoading } = useQuery<Chapter[]>({
    queryKey: ['chapters', bookId],
    queryFn: async () => {
      const res = await fetch(`/api/chapters?bookId=${bookId}`);
      if (!res.ok) throw new Error('Failed to load chapters');
      const data = await res.json();
      return data.data || [];
    },
  });

  // Determine current chapter ID from query params, localStorage, or default to first chapter
  React.useEffect(() => {
    if (isChaptersLoading || chapters.length === 0) return;

    const queryChId = searchParams.get('chapterId');
    if (queryChId) {
      setActiveChapterId(queryChId);
      localStorage.setItem(`book-vox-last-chapter-${bookId}`, queryChId);
      return;
    }

    const lastReadChId = localStorage.getItem(`book-vox-last-chapter-${bookId}`);
    if (lastReadChId && chapters.some((c) => c._id === lastReadChId)) {
      setActiveChapterId(lastReadChId);
      router.replace(`/books/${bookId}/read?chapterId=${lastReadChId}`);
      return;
    }

    // Default to first chapter
    const firstChId = chapters[0]?._id;
    if (firstChId) {
      setActiveChapterId(firstChId);
      router.replace(`/books/${bookId}/read?chapterId=${firstChId}`);
    }
  }, [chapters, isChaptersLoading, searchParams, bookId, router]);

  // Query for chapter content
  const { data: chapter, isLoading: isChapterLoading } = useQuery<Chapter>({
    queryKey: ['chapter', activeChapterId],
    queryFn: async () => {
      if (!activeChapterId) throw new Error('No chapter ID');
      const res = await fetch(`/api/chapters/${activeChapterId}`);
      if (!res.ok) throw new Error('Failed to load chapter text');
      const data = await res.json();
      return data.data;
    },
    enabled: !!activeChapterId,
  });

  // Navigation handlers
  const currentChapterIndex = chapters.findIndex((c) => c._id === activeChapterId);
  const hasPrevious = currentChapterIndex > 0;
  const hasNext = currentChapterIndex < chapters.length - 1;

  const navigateToChapter = (id: string) => {
    setActiveChapterId(id);
    localStorage.setItem(`book-vox-last-chapter-${bookId}`, id);
    router.push(`/books/${bookId}/read?chapterId=${id}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setIsTocOpen(false);
  };

  const handleNext = () => {
    if (hasNext) {
      navigateToChapter(chapters[currentChapterIndex + 1]._id);
    }
  };

  const handlePrevious = () => {
    if (hasPrevious) {
      navigateToChapter(chapters[currentChapterIndex - 1]._id);
    }
  };

  // Split chapter text into clean paragraphs
  const paragraphs = React.useMemo(() => {
    if (!chapter?.text) return [];
    return chapter.text.split(/\n\s*\n+/).filter(Boolean);
  }, [chapter?.text]);

  const activeStyles = THEME_STYLES[theme];

  // Render Loading States
  const isLoading = isBookLoading || isChaptersLoading || isChapterLoading;
  if (isLoading && !chapter) {
    return (
      <div className={cn('min-h-screen flex flex-col items-center justify-center', activeStyles.bg, activeStyles.text)}>
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin opacity-80" />
          <p className="text-sm font-medium opacity-70">Loading chapter content...</p>
        </div>
      </div>
    );
  }

  // Render Empty or Error States
  if (!book || chapters.length === 0) {
    return (
      <div className={cn('min-h-screen flex flex-col items-center justify-center p-6 text-center', activeStyles.bg, activeStyles.text)}>
        <h2 className="text-xl font-bold mb-2">No chapters found for this book</h2>
        <p className="opacity-70 text-sm max-w-sm mb-6">
          You need to add scanned pages and compile them into chapters before reading.
        </p>
        <Link href={`/books/${bookId}`} className="underline text-sm font-medium">
          Back to Book Details
        </Link>
      </div>
    );
  }

  return (
    <div className={cn('min-h-screen flex flex-col transition-colors duration-200', activeStyles.bg, activeStyles.text)}>
      {/* 1. Header Bar */}
      <header
        className={cn(
          'sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b transition-colors duration-200',
          activeStyles.headerBg
        )}
      >
        <div className="flex items-center gap-2">
          <Link
            href={`/books/${bookId}`}
            className={cn(
              'inline-flex items-center justify-center h-9 w-9 rounded-md transition-colors',
              activeStyles.buttonGhost
            )}
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="hidden sm:block">
            <h1 className="text-xs font-bold truncate max-w-[180px]">{book.title}</h1>
            {book.author && <p className="text-[10px] opacity-70 truncate max-w-[180px]">by {book.author}</p>}
          </div>
        </div>

        {/* Chapter title (center) */}
        <div className="text-center flex-1 mx-2 sm:mx-4 min-w-0">
          <h2 className="text-sm font-bold truncate">
            {chapter ? `Ch ${chapter.chapterNumber}: ${chapter.title}` : 'Reading'}
          </h2>
          <p className="text-[9px] uppercase tracking-wider opacity-60 font-semibold sm:hidden">
            {book.title}
          </p>
        </div>

        {/* Menu Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Typography Settings Popover */}
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn('h-9 w-9 rounded-md transition-colors', activeStyles.buttonGhost)}
                >
                  <Settings2 className="h-4 w-4" />
                </Button>
              }
            />
            <PopoverContent
              align="end"
              sideOffset={6}
              className={cn('w-72 shadow-lg border p-4 flex flex-col gap-4', activeStyles.popoverBg)}
            >
              <div className="space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider opacity-70">Theme</h4>
                <div className="grid grid-cols-3 gap-2">
                  {(['sepia', 'eink', 'night'] as ReaderTheme[]).map((t) => {
                    const label = t === 'sepia' ? 'Sepia' : t === 'eink' ? 'White' : 'Night';
                    const activeBg = t === 'sepia' ? 'bg-[#f4ecd8] border-[#e4d6b6] text-[#2f2418]' : t === 'eink' ? 'bg-white border-neutral-300 text-black' : 'bg-zinc-900 border-zinc-800 text-zinc-100';
                    return (
                      <button
                        key={t}
                        onClick={() => updateTheme(t)}
                        className={cn(
                          'flex items-center justify-center text-xs font-medium py-2 rounded border transition-all relative',
                          activeBg,
                          theme === t ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : 'opacity-80 hover:opacity-100'
                        )}
                      >
                        {label}
                        {theme === t && <Check className="absolute top-1 right-1 h-3 w-3" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Separator className={activeStyles.border} />

              <div className="space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider opacity-70">Font Style</h4>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => updateFontFamily('serif')}
                    className={cn(
                      'py-2 px-3 text-xs font-serif rounded border text-center font-medium',
                      fontFamily === 'serif' ? activeStyles.buttonActive : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                    )}
                  >
                    Georgia (Serif)
                  </button>
                  <button
                    onClick={() => updateFontFamily('sans')}
                    className={cn(
                      'py-2 px-3 text-xs font-sans rounded border text-center font-medium',
                      fontFamily === 'sans' ? activeStyles.buttonActive : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                    )}
                  >
                    System (Sans)
                  </button>
                </div>
              </div>

              <Separator className={activeStyles.border} />

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-xs uppercase tracking-wider opacity-70">Font Size</h4>
                  <span className="text-xs font-mono">{12 + fontSize * 2}px</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn('flex-1 h-8 text-xs font-bold border', activeStyles.buttonGhost)}
                    disabled={fontSize <= 1}
                    onClick={() => updateFontSize(fontSize - 1)}
                  >
                    A-
                  </Button>
                  <div className="flex-1 text-center text-xs font-medium">Level {fontSize}</div>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn('flex-1 h-8 text-xs font-bold border', activeStyles.buttonGhost)}
                    disabled={fontSize >= 6}
                    onClick={() => updateFontSize(fontSize + 1)}
                  >
                    A+
                  </Button>
                </div>
              </div>

              <Separator className={activeStyles.border} />

              <div className="space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider opacity-70">Line Spacing</h4>
                <div className="grid grid-cols-3 gap-1">
                  {(['normal', 'relaxed', 'loose'] as ReaderLineHeight[]).map((lh) => {
                    const label = lh === 'normal' ? 'Normal' : lh === 'relaxed' ? 'Relaxed' : 'Loose';
                    return (
                      <button
                        key={lh}
                        onClick={() => updateLineHeight(lh)}
                        className={cn(
                          'py-1.5 text-xs font-medium rounded border text-center capitalize',
                          lineHeight === lh ? activeStyles.buttonActive : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Table of Contents Sheet Trigger */}
          <Sheet open={isTocOpen} onOpenChange={setIsTocOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn('h-9 w-9 rounded-md transition-colors', activeStyles.buttonGhost)}
                >
                  <Menu className="h-5 w-5" />
                </Button>
              }
            />
            <SheetContent
              side="right"
              className={cn('w-[320px] sm:w-[350px] p-6 flex flex-col', activeStyles.sheetBg)}
            >
              <SheetHeader className="border-b pb-4">
                <SheetTitle className={cn('text-lg font-bold flex items-center gap-2', activeStyles.text)}>
                  <BookOpen className="h-5 w-5" />
                  Table of Contents
                </SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto py-4 space-y-1.5">
                {chapters.map((ch) => {
                  const isCurrent = ch._id === activeChapterId;
                  return (
                    <button
                      key={ch._id}
                      onClick={() => navigateToChapter(ch._id)}
                      className={cn(
                        'w-full text-left p-3 rounded-md border text-sm font-semibold transition-all flex items-center justify-between',
                        isCurrent
                          ? 'border-primary bg-primary/5 font-bold'
                          : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5 opacity-80'
                      )}
                    >
                      <span className="truncate pr-2">
                        Chapter {ch.chapterNumber}: {ch.title}
                      </span>
                      {isCurrent && <Badge variant="secondary" className={cn('text-[9px] px-1 py-0', activeStyles.badgeBg)}>Reading</Badge>}
                    </button>
                  );
                })}
              </div>
              <div className="border-t pt-4">
                <Button className="w-full" variant="outline" onClick={() => setIsTocOpen(false)}>
                  Close
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* 2. Reading Content Area */}
      <main className="flex-1 py-10 px-4 sm:px-6 md:px-8">
        <article className="max-w-2xl mx-auto">
          {/* Chapter Header details */}
          <div className="text-center mb-10 space-y-3">
            <Badge variant="outline" className={cn('text-[10px] tracking-widest uppercase font-semibold border px-3.5 py-1', activeStyles.badgeBg)}>
              Chapter {chapter?.chapterNumber} of {chapters.length}
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {chapter?.title}
            </h1>
            <div className="flex justify-center items-center gap-2">
              <span className="w-8 h-[1px] bg-foreground/20" />
              <span className="text-xs opacity-60 italic">Reading Mode</span>
              <span className="w-8 h-[1px] bg-foreground/20" />
            </div>
          </div>

          {/* Reading text body */}
          <div
            className={cn(
              'font-serif selection:bg-primary/20',
              FONT_CLASSES[fontFamily],
              FONT_SIZE_CLASSES[fontSize as keyof typeof FONT_SIZE_CLASSES],
              LINE_HEIGHT_CLASSES[lineHeight]
            )}
            style={{ textJustify: 'inter-word' }}
          >
            {paragraphs.length === 0 ? (
              <p className="italic opacity-60 text-center py-12">This chapter contains no text content.</p>
            ) : (
              paragraphs.map((p, idx) => (
                <p key={idx} className="mb-6 text-justify indent-4 leading-relaxed sm:indent-6">
                  {p}
                </p>
              ))
            )}
          </div>
        </article>
      </main>

      {/* 3. Footer Navigation Bar */}
      <footer
        className={cn(
          'sticky bottom-0 z-20 flex items-center justify-between px-6 py-4 border-t transition-colors duration-200',
          activeStyles.footerBg
        )}
      >
        <Button
          variant="outline"
          size="sm"
          disabled={!hasPrevious}
          onClick={handlePrevious}
          className={cn('gap-1 border font-medium', activeStyles.buttonGhost)}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Previous Chapter</span>
          <span className="sm:hidden">Prev</span>
        </Button>

        {/* Pagination Info */}
        <span className="text-xs font-medium font-mono opacity-80">
          Ch {chapter?.chapterNumber} / {chapters.length}
        </span>

        <Button
          variant="outline"
          size="sm"
          disabled={!hasNext}
          onClick={handleNext}
          className={cn('gap-1 border font-medium', activeStyles.buttonGhost)}
        >
          <span className="hidden sm:inline">Next Chapter</span>
          <span className="sm:hidden">Next</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </footer>
    </div>
  );
}

export default function BookReaderPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = React.use(params);

  return (
    <React.Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#f4ecd8] text-[#2f2418]">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-8 w-8 animate-spin opacity-80" />
            <p className="text-sm font-medium opacity-70">Entering e-reader...</p>
          </div>
        </div>
      }
    >
      <ReaderContent bookId={bookId} />
    </React.Suspense>
  );
}
