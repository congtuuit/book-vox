'use client';

import { Suspense, useEffect, useState, useRef, useTransition } from 'react';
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
  Edit,
  FolderCheck,
  CheckSquare,
  Square,
  Check,
  Combine,
  X,
  ChevronLeft,
  ChevronDown,
  FileText,
  Save,
  Headphones,
  Play,
  Volume2,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { logger } from '@/lib/utils/logger';
import { toast } from '@/components/ui/toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';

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
  normalizedText?: string;
  ocr: {
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REVIEW_REQUIRED';
    error?: string;
  };
}

interface Chapter {
  _id: string;
  bookId: string;
  chapterNumber: number;
  title: string;
  text: string;
  audio: {
    status: 'NONE' | 'GENERATING' | 'READY' | 'FAILED';
    duration?: number;
  };
}

function ScanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const bookIdParam = searchParams.get('bookId');
  const tabParam = searchParams.get('tab') || 'pages';

  const queryClient = useQueryClient();

  const [selectedBookId, setSelectedBookId] = useState<string>(bookIdParam || '');
  const [activeTab, setActiveTab] = useState<string>(tabParam);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  // Quick Book Creator states
  const [showCreator, setShowCreator] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newLang, setNewLang] = useState<'en' | 'vi'>('vi');
  const [isPending, startTransition] = useTransition();

  // Chapter Creation States
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterText, setChapterText] = useState('');
  const [selectedPagesForChapter, setSelectedPagesForChapter] = useState<string[]>([]);
  const [creatingChapter, setCreatingChapter] = useState(false);

  // Quick View / Edit Page OCR Text states
  const [previewPage, setPreviewPage] = useState<BookPage | null>(null);
  const [previewText, setPreviewText] = useState('');
  const [savingPreview, setSavingPreview] = useState(false);

  // Chapter Editing States
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editText, setEditText] = useState('');
  const [updatingChapter, setUpdatingChapter] = useState(false);

  // Chapter Merging States
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [isMerging, setIsMerging] = useState(false);
  const [mergedTitle, setMergedTitle] = useState('');
  const [mergingChapters, setMergingChapters] = useState(false);

  // TTS Voice & Preview Dialog States
  const [ttsChapterId, setTtsChapterId] = useState<string | null>(null);
  const [voices, setVoices] = useState<Array<{ id: string; name: string; gender: string }>>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Update URL search parameters when tab changes
  const handleTabChange = (val: string) => {
    setActiveTab(val);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', val);
    window.history.pushState({}, '', url.toString());
  };

  // Sync selectedBookId with query params if changed
  useEffect(() => {
    if (selectedBookId) {
      const url = new URL(window.location.href);
      url.searchParams.set('bookId', selectedBookId);
      window.history.pushState({}, '', url.toString());
    }
  }, [selectedBookId]);

  // 1. Fetch available books (draft/processing status first)
  const { data: books = [], isLoading: loadingBooks } = useQuery<Book[]>({
    queryKey: ['books'],
    queryFn: async () => {
      const res = await fetch('/api/books?limit=100');
      if (!res.ok) throw new Error('Failed to load books');
      const data = await res.json();
      return data.data?.items || [];
    },
  });

  const currentBook = books.find((b) => b._id === selectedBookId) || null;

  // Load voices for current book language
  useEffect(() => {
    async function loadVoices() {
      if (!currentBook) return;
      try {
        const lang = currentBook.language || 'vi';
        const res = await fetch(`/api/tts/voices?lang=${lang}`);
        if (res.ok) {
          const result = await res.json();
          const voiceList = result.data || [];
          setVoices(voiceList);
          if (voiceList.length > 0) {
            setSelectedVoice(voiceList[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load TTS voices', err);
      }
    }
    loadVoices();
  }, [currentBook]);

  // Cleanup preview audio on unmount
  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  const playVoicePreview = (voiceId: string) => {
    if (previewingVoice === voiceId || loadingPreview === voiceId) {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      setPreviewingVoice(null);
      setLoadingPreview(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }

    setLoadingPreview(voiceId);

    fetch(`/api/tts/preview?voice=${encodeURIComponent(voiceId)}&lang=${currentBook?.language || 'vi'}`)
      .then(async (res) => {
        if (!res.ok) {
          try {
            const errData = await res.json();
            throw new Error(errData.error || `HTTP ${res.status}`);
          } catch {
            throw new Error(`Failed to generate voice preview (HTTP ${res.status})`);
          }
        }
        return res.blob();
      })
      .then((blob) => {
        const audioUrl = URL.createObjectURL(blob);
        const audio = new Audio(audioUrl);
        previewAudioRef.current = audio;

        audio.onplaying = () => {
          setLoadingPreview(null);
          setPreviewingVoice(voiceId);
        };

        audio.onended = () => {
          setPreviewingVoice(null);
          setLoadingPreview(null);
          previewAudioRef.current = null;
          URL.revokeObjectURL(audioUrl);
        };

        audio.onerror = () => {
          setPreviewingVoice(null);
          setLoadingPreview(null);
          previewAudioRef.current = null;
          URL.revokeObjectURL(audioUrl);
          toast.add({
            title: 'Error',
            description: 'Failed to play the audio stream. Please try again.',
            type: 'error',
          });
        };

        audio.play().catch((err) => {
          console.error('Failed to play preview:', err);
          setPreviewingVoice(null);
          setLoadingPreview(null);
          previewAudioRef.current = null;
          URL.revokeObjectURL(audioUrl);
        });
      })
      .catch((err) => {
        console.error('Failed to load voice preview:', err);
        setPreviewingVoice(null);
        setLoadingPreview(null);
        previewAudioRef.current = null;
        toast.add({
          title: 'TTS Provider Error',
          description: err.message || 'Failed to play voice preview. Please check your network or TTS configuration.',
          type: 'error',
        });
      });
  };

  // 2. Fetch pages if a book is selected
  // Poll pages query every 3 seconds if any pages are in PROCESSING state
  const { data: pages = [], isLoading: loadingPages } = useQuery<BookPage[]>({
    queryKey: ['pages', selectedBookId],
    queryFn: async () => {
      const res = await fetch(`/api/books/${selectedBookId}/pages`);
      if (!res.ok) throw new Error('Failed to load pages');
      const data = await res.json();
      return data.data || [];
    },
    enabled: !!selectedBookId,
    refetchInterval: (query) => {
      const hasProcessing = query.state.data?.some((p) => p.ocr.status === 'PROCESSING');
      return hasProcessing ? 3000 : false;
    },
  });

  // 3. Fetch chapters if a book is selected and we are on chapters tab
  const { data: chapters = [], isLoading: loadingChapters } = useQuery<Chapter[]>({
    queryKey: ['chapters', selectedBookId],
    queryFn: async () => {
      const res = await fetch(`/api/chapters?bookId=${selectedBookId}`);
      if (!res.ok) throw new Error('Failed to load chapters');
      const data = await res.json();
      return data.data || [];
    },
    enabled: !!selectedBookId && activeTab === 'chapters',
    refetchInterval: (query) => {
      const hasGenerating = query.state.data?.some((c) => c.audio.status === 'GENERATING');
      return hasGenerating ? 3000 : false;
    },
  });

  // 4. Quick create book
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
          queryClient.setQueryData(['books'], (prev: Book[] = []) => [createdBook, ...prev]);
          setSelectedBookId(createdBook._id);
          setShowCreator(false);
          setNewTitle('');
          setNewAuthor('');
          toast.add({
            title: 'Book created',
            description: `"${createdBook.title}" is ready.`,
            type: 'success',
          });
        }
      } catch (err) {
        logger.error('Failed to quick create book', err, 'ScanPage');
        toast.add({
          title: 'Error',
          description: 'Failed to create book.',
          type: 'error',
        });
      }
    });
  };

  // 5. Handle file uploads (multi-file support)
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
      }

      setUploadProgress('All uploads completed successfully!');
      setTimeout(() => setUploadProgress(''), 3000);
      toast.add({
        title: 'Upload completed',
        description: `Successfully uploaded ${total} pages. OCR triggered.`,
        type: 'success',
      });
    } catch (err: any) {
      logger.error('Failed upload batch', err, 'ScanPage');
      setUploadProgress('Upload failed. Please try again.');
      toast.add({
        title: 'Upload failed',
        description: err.message || 'Could not upload files.',
        type: 'error',
      });
    } finally {
      setUploading(false);
      queryClient.invalidateQueries({ queryKey: ['pages', selectedBookId] });
      queryClient.invalidateQueries({ queryKey: ['book', selectedBookId] });
    }
  };

  // 6. Delete page
  const handleDeletePage = async (pageId: string) => {
    if (!confirm('Are you sure you want to delete this page?')) return;

    try {
      const res = await fetch(`/api/books/${selectedBookId}/pages/${pageId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.add({
          title: 'Deleted',
          description: 'Page deleted successfully.',
          type: 'success',
        });
        queryClient.invalidateQueries({ queryKey: ['pages', selectedBookId] });
        queryClient.invalidateQueries({ queryKey: ['book', selectedBookId] });
      }
    } catch (err) {
      logger.error('Failed to delete page', err, 'ScanPage');
      toast.add({
        title: 'Delete failed',
        description: 'Failed to delete page.',
        type: 'error',
      });
    }
  };

  // 7. Reorder pages (Move Up / Down)
  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= pages.length) return;

    const newPages = [...pages];
    const temp = newPages[index];
    newPages[index] = newPages[targetIndex];
    newPages[targetIndex] = temp;

    // Optimistically update pages list
    queryClient.setQueryData(
      ['pages', selectedBookId],
      newPages.map((p, idx) => ({ ...p, pageNumber: idx + 1 }))
    );

    try {
      const pageIds = newPages.map((p) => p._id);
      const res = await fetch(`/api/books/${selectedBookId}/pages/reorder`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageIds }),
      });

      if (!res.ok) throw new Error('Reorder request failed');
    } catch (err) {
      logger.error('Failed to save reordered page list', err, 'ScanPage');
      queryClient.invalidateQueries({ queryKey: ['pages', selectedBookId] });
    }
  };

  // 8. Run or Retry OCR on a single page
  const handleRunPageOCR = async (pageId: string) => {
    // Optimistically set status
    queryClient.setQueryData(['pages', selectedBookId], (prev: BookPage[] = []) =>
      prev.map((p) => (p._id === pageId ? { ...p, ocr: { ...p.ocr, status: 'PROCESSING' as const } } : p))
    );

    try {
      toast.add({
        title: 'OCR Triggered',
        description: 'Processing page text...',
        type: 'loading',
      });

      const res = await fetch(`/api/books/${selectedBookId}/pages/${pageId}/ocr`, {
        method: 'POST',
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete OCR');
      }

      queryClient.invalidateQueries({ queryKey: ['pages', selectedBookId] });
      toast.add({
        title: 'OCR Triggered successfully',
        description: 'Analyzing in the background...',
        type: 'success',
      });
    } catch (err: any) {
      logger.error(`OCR failed for page ${pageId}`, err, 'ScanPage');
      queryClient.invalidateQueries({ queryKey: ['pages', selectedBookId] });
      toast.add({
        title: 'OCR trigger failed',
        description: err?.message || 'Could not process page.',
        type: 'error',
      });
    }
  };

  // 8.5 Save preview text
  const handleSavePreviewText = async () => {
    if (!previewPage || !selectedBookId) return;

    try {
      setSavingPreview(true);
      const res = await fetch(`/api/books/${selectedBookId}/pages/${previewPage._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ normalizedText: previewText }),
      });

      if (!res.ok) throw new Error('Failed to update page text');

      toast.add({
        title: 'Text updated',
        description: `Page ${previewPage.pageNumber} text saved successfully.`,
        type: 'success',
      });

      setPreviewPage((prev) => (prev ? { ...prev, normalizedText: previewText } : null));
      queryClient.invalidateQueries({ queryKey: ['pages', selectedBookId] });
    } catch (err: any) {
      logger.error('Failed to update preview text', err, 'ScanPage');
      toast.add({
        title: 'Error',
        description: err.message || 'Could not save page text.',
        type: 'error',
      });
    } finally {
      setSavingPreview(false);
    }
  };

  // 9. Sync chapter creation text when selected pages change
  useEffect(() => {
    if (selectedPagesForChapter.length === 0) {
      setChapterText('');
      return;
    }

    // Sort page IDs by their sequence in the book pages
    const sortedPageIds = [...selectedPagesForChapter].sort((a, b) => {
      const pA = pages.find((p) => p._id === a);
      const pB = pages.find((p) => p._id === b);
      return (pA?.pageNumber || 0) - (pB?.pageNumber || 0);
    });

    const combined = sortedPageIds
      .map((id) => {
        const p = pages.find((page) => page._id === id);
        return p?.normalizedText || '';
      })
      .filter((text) => text.trim().length > 0)
      .join('\n\n');

    setChapterText(combined);
  }, [selectedPagesForChapter, pages]);

  // 10. Create Chapter
  const handleCreateChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterTitle.trim() || !chapterText.trim()) return;

    try {
      setCreatingChapter(true);
      const res = await fetch('/api/chapters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: selectedBookId,
          title: chapterTitle,
          text: chapterText,
          language: currentBook?.language || 'en',
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create chapter');

      toast.add({
        title: 'Chapter Created',
        description: `"${chapterTitle}" added successfully.`,
        type: 'success',
      });

      setChapterTitle('');
      setChapterText('');
      setSelectedPagesForChapter([]);
      queryClient.invalidateQueries({ queryKey: ['chapters', selectedBookId] });
      queryClient.invalidateQueries({ queryKey: ['book', selectedBookId] });
    } catch (err: any) {
      logger.error('Failed to create chapter', err, 'ScanPage');
      toast.add({
        title: 'Error',
        description: err.message || 'Could not create chapter.',
        type: 'error',
      });
    } finally {
      setCreatingChapter(false);
    }
  };

  // 11. Edit Chapter Modal
  const openEditChapter = (chapter: Chapter) => {
    setEditingChapter(chapter);
    setEditTitle(chapter.title);
    setEditText(chapter.text);
  };

  const handleUpdateChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChapter || !editTitle.trim() || !editText.trim()) return;

    try {
      setUpdatingChapter(true);
      const res = await fetch(`/api/chapters/${editingChapter._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle,
          text: editText,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update chapter');

      toast.add({
        title: 'Chapter updated',
        description: 'Successfully updated chapter text.',
        type: 'success',
      });

      setEditingChapter(null);
      queryClient.invalidateQueries({ queryKey: ['chapters', selectedBookId] });
    } catch (err: any) {
      logger.error('Failed to update chapter', err, 'ScanPage');
      toast.add({
        title: 'Error',
        description: err.message || 'Failed to update chapter.',
        type: 'error',
      });
    } finally {
      setUpdatingChapter(false);
    }
  };

  // 12. Delete Chapter
  const handleDeleteChapter = async (chapterId: string) => {
    if (!confirm('Are you sure you want to delete this chapter?')) return;

    try {
      const res = await fetch(`/api/chapters/${chapterId}`, {
        method: 'DELETE',
      });

      if (!res.ok) throw new Error('Failed to delete chapter');

      toast.add({
        title: 'Chapter deleted',
        description: 'Deleted chapter successfully.',
        type: 'success',
      });

      queryClient.invalidateQueries({ queryKey: ['chapters', selectedBookId] });
      queryClient.invalidateQueries({ queryKey: ['book', selectedBookId] });
    } catch (err: any) {
      logger.error('Failed to delete chapter', err, 'ScanPage');
      toast.add({
        title: 'Error',
        description: err.message || 'Could not delete chapter.',
        type: 'error',
      });
    }
  };

  // 12b. Generate Audio for Chapter
  const handleGenerateAudio = async (chapterId: string, voice = 'alloy') => {
    try {
      const res = await fetch(`/api/books/${selectedBookId}/chapters/${chapterId}/audio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice }),
      });

      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ['chapters', selectedBookId] });
        toast.add({
          title: 'Audio Generation Started',
          description: 'Audiobook file is generating in the background.',
          type: 'success',
        });
      } else {
        const data = await res.json();
        throw new Error(data.error || 'Failed to trigger audio generation');
      }
    } catch (err: any) {
      logger.error('Failed to generate audio', err, 'ScanPage');
      toast.add({
        title: 'Audio Generation Error',
        description: err.message || 'Failed to start audio generation.',
        type: 'error',
      });
    }
  };

  // 13. Reorder Chapters
  const handleMoveChapter = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= chapters.length) return;

    const newChapters = [...chapters];
    const temp = newChapters[index];
    newChapters[index] = newChapters[targetIndex];
    newChapters[targetIndex] = temp;

    // Optimistically update
    queryClient.setQueryData(
      ['chapters', selectedBookId],
      newChapters.map((c, idx) => ({ ...c, chapterNumber: idx + 1 }))
    );

    try {
      const chapterIds = newChapters.map((c) => c._id);
      const res = await fetch(`/api/books/${selectedBookId}/chapters/reorder`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chapterIds }),
      });

      if (!res.ok) throw new Error('Failed to reorder chapters');
    } catch (err) {
      logger.error('Failed to save reordered chapter list', err, 'ScanPage');
      queryClient.invalidateQueries({ queryKey: ['chapters', selectedBookId] });
    }
  };

  // 14. Toggle chapter selection for merge
  const toggleChapterSelection = (chapterId: string) => {
    setSelectedChapters((prev) =>
      prev.includes(chapterId) ? prev.filter((id) => id !== chapterId) : [...prev, chapterId]
    );
  };

  // 15. Merge Chapters
  const handleMergeChapters = async () => {
    if (selectedChapters.length < 2 || !mergedTitle.trim()) return;

    try {
      setMergingChapters(true);
      // Sort selectedChapters according to their chapterNumber sequence
      const sortedSelectedIds = [...selectedChapters].sort((a, b) => {
        const cA = chapters.find((c) => c._id === a);
        const cB = chapters.find((c) => c._id === b);
        return (cA?.chapterNumber || 0) - (cB?.chapterNumber || 0);
      });

      const res = await fetch(`/api/books/${selectedBookId}/chapters/merge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterIds: sortedSelectedIds,
          newTitle: mergedTitle,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to merge chapters');

      toast.add({
        title: 'Chapters merged',
        description: `Successfully merged into "${mergedTitle}"`,
        type: 'success',
      });

      setSelectedChapters([]);
      setMergedTitle('');
      setIsMerging(false);
      queryClient.invalidateQueries({ queryKey: ['chapters', selectedBookId] });
      queryClient.invalidateQueries({ queryKey: ['book', selectedBookId] });
    } catch (err: any) {
      logger.error('Failed to merge chapters', err, 'ScanPage');
      toast.add({
        title: 'Error',
        description: err.message || 'Could not merge chapters.',
        type: 'error',
      });
    } finally {
      setMergingChapters(false);
    }
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-6 space-y-6 pb-24">
      {/* Back button */}
      {selectedBookId && (
        <button
          onClick={() => {
            setSelectedBookId('');
            setActiveTab('pages');
            const url = new URL(window.location.href);
            url.searchParams.delete('bookId');
            url.searchParams.delete('tab');
            window.history.pushState({}, '', url.toString());
          }}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Book Selection
        </button>
      )}

      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Scan & Organize Book</h1>
        <p className="text-muted-foreground">Upload pages, run OCR, and group text into chapters.</p>
      </div>

      {/* Book Selection Section */}
      {!selectedBookId && (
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
      )}

      {/* Tabs Layout — Active only if book is selected */}
      {selectedBookId && currentBook && (
        <div className="space-y-6">
          {/* Header Info */}
          <div className="flex items-center justify-between border-b pb-4">
            <div>
              <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                <BookIcon className="h-6 w-6 text-primary" />
                {currentBook.title}
              </h2>
              <p className="text-sm text-muted-foreground">
                {currentBook.author ? `by ${currentBook.author} • ` : ''}
                {currentBook.language === 'en' ? 'English' : 'Tiếng Việt'}
              </p>
            </div>
            <Link href={`/books/${selectedBookId}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              View Book Details
            </Link>
          </div>

          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="pages">Pages & Scanning ({pages.length})</TabsTrigger>
              <TabsTrigger value="chapters">Chapter Builder ({chapters.length})</TabsTrigger>
            </TabsList>

            {/* TAB 1: Pages & Scanning */}
            <TabsContent value="pages" className="space-y-6 pt-4">
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Upload className="h-5 w-5 text-primary" />
                    Upload or Scan Pages
                  </CardTitle>
                  <CardDescription>
                    Add page images to the book. OCR will run automatically in the background.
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
                      Supports multi-file upload, camera capture and image formats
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
                <h3 className="font-bold text-lg">Scanned Pages</h3>

                {loadingPages ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="aspect-[2/3] w-full rounded-lg" />
                    ))}
                  </div>
                ) : pages.length === 0 ? (
                  <div className="text-center py-16 border rounded-lg bg-muted/10">
                    <BookIcon className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                    <h4 className="font-semibold text-sm mb-1">No pages scanned yet</h4>
                    <p className="text-muted-foreground text-xs">
                      Upload files above to build your page database.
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
                            className={cn(
                              'absolute bottom-2 left-2 bg-black/60 text-white font-sans text-[10px]',
                              page.ocr.status === 'FAILED' && 'bg-red-600 text-white',
                              page.ocr.status === 'PROCESSING' && 'bg-blue-600 text-white animate-pulse'
                            )}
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
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              disabled={page.ocr.status === 'PROCESSING'}
                              onClick={() => handleRunPageOCR(page._id)}
                              title={page.ocr.status === 'FAILED' ? 'Retry OCR' : 'Run OCR'}
                            >
                              {page.ocr.status === 'PROCESSING' ? (
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                              ) : (
                                <Sparkles
                                  className={cn(
                                    'h-4 w-4',
                                    page.ocr.status === 'FAILED' && 'text-red-500',
                                    page.ocr.status === 'COMPLETED' && 'text-primary'
                                  )}
                                />
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                setPreviewPage(page);
                                setPreviewText(page.normalizedText || '');
                              }}
                              title="Quick View OCR Text"
                            >
                              <FileText
                                className={cn(
                                  'h-4 w-4',
                                  page.normalizedText && page.normalizedText.trim().length > 0
                                    ? 'text-primary font-bold'
                                    : 'text-muted-foreground'
                                )}
                              />
                            </Button>
                            <Link
                              href={`/books/${selectedBookId}/pages/${page._id}/edit`}
                              className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'h-8 w-8 p-0' })}
                            >
                              <Edit className="h-4 w-4" />
                            </Link>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeletePage(page._id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardFooter>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            </TabsContent>

            {/* TAB 2: Chapter Builder */}
            <TabsContent value="chapters" className="space-y-6 pt-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

                {/* LEFT COLUMN: Create Chapter (5 cols on lg) */}
                <div className="lg:col-span-5 space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Plus className="h-5 w-5 text-primary" />
                        Create Chapter
                      </CardTitle>
                      <CardDescription>
                        Create a chapter from OCR-parsed pages. Select pages to merge their text automatically.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={handleCreateChapter} className="space-y-4">
                        {/* Title */}
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Chapter Title</label>
                          <Input
                            placeholder="E.g. Chapter 1: The Beginning"
                            value={chapterTitle}
                            onChange={(e) => setChapterTitle(e.target.value)}
                            required
                          />
                        </div>

                        {/* Page selection grid */}
                        <div className="space-y-2">
                          <label className="text-sm font-medium block">
                            Select Pages ({selectedPagesForChapter.length} selected)
                          </label>
                          {pages.length === 0 ? (
                            <p className="text-xs text-muted-foreground border border-dashed p-4 text-center rounded-md">
                              No pages available. Upload scan pages first.
                            </p>
                          ) : (
                            <div className="max-h-[160px] overflow-y-auto border rounded-md p-2 divide-y divide-border">
                              {pages.map((p) => {
                                const isSelected = selectedPagesForChapter.includes(p._id);
                                const hasText = p.normalizedText && p.normalizedText.trim().length > 0;

                                return (
                                  <button
                                    key={p._id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedPagesForChapter((prev) =>
                                        prev.includes(p._id) ? prev.filter((id) => id !== p._id) : [...prev, p._id]
                                      );
                                    }}
                                    className="w-full flex items-center justify-between py-1.5 px-2 hover:bg-muted/50 rounded-sm text-left transition"
                                  >
                                    <div className="flex items-center gap-2">
                                      {isSelected ? (
                                        <CheckSquare className="h-4 w-4 text-primary" />
                                      ) : (
                                        <Square className="h-4 w-4 text-muted-foreground" />
                                      )}
                                      <span className="text-sm font-medium">Page {p.pageNumber}</span>
                                    </div>
                                    <Badge
                                      variant={p.ocr.status === 'COMPLETED' ? 'default' : 'secondary'}
                                      className="text-[10px] scale-90"
                                    >
                                      {p.ocr.status === 'COMPLETED'
                                        ? hasText
                                          ? 'Text parsed'
                                          : 'Empty text'
                                        : p.ocr.status}
                                    </Badge>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Chapter Text */}
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Chapter Content</label>
                          <Textarea
                            placeholder="Text content of the chapter..."
                            value={chapterText}
                            onChange={(e) => setChapterText(e.target.value)}
                            rows={8}
                            className="font-mono text-xs"
                            required
                          />
                        </div>

                        <Button type="submit" className="w-full" disabled={creatingChapter || !chapterText.trim()}>
                          {creatingChapter ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Creating...
                            </>
                          ) : (
                            'Save Chapter'
                          )}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                </div>

                {/* RIGHT COLUMN: Chapters List & Merge (7 cols on lg) */}
                <div className="lg:col-span-7 space-y-6">
                  {/* Merge Action Banner */}
                  {selectedChapters.length >= 2 && (
                    <Card className="border-primary bg-primary/5">
                      <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <Combine className="h-5 w-5 text-primary" />
                          <div>
                            <div className="font-semibold text-sm">
                              Merge {selectedChapters.length} Chapters
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Merge text files of selected chapters in chronological order.
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedChapters([])}
                            className="flex-1 sm:flex-initial"
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setIsMerging(true)}
                            className="flex-1 sm:flex-initial"
                          >
                            Merge Selected
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Chapters List */}
                  <Card>
                    <CardHeader className="pb-4 flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">Chapters List</CardTitle>
                        <CardDescription>Review, reorder, and manage chapters.</CardDescription>
                      </div>
                      {chapters.length > 0 && selectedChapters.length === 0 && (
                        <div className="text-xs text-muted-foreground border px-2 py-1 rounded bg-muted/20">
                          Select checkboxes to merge chapters
                        </div>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {loadingChapters ? (
                        <div className="space-y-3">
                          {Array.from({ length: 3 }).map((_, i) => (
                            <Skeleton key={i} className="h-20 w-full rounded-md" />
                          ))}
                        </div>
                      ) : chapters.length === 0 ? (
                        <div className="text-center py-12 border border-dashed rounded-lg">
                          <FolderCheck className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                          <h4 className="font-semibold text-sm mb-1">No chapters created yet</h4>
                          <p className="text-muted-foreground text-xs">
                            Select scanned pages on the left to merge into chapters.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {chapters.map((chapter, idx) => {
                            const isChecked = selectedChapters.includes(chapter._id);

                            return (
                              <div
                                key={chapter._id}
                                className={cn(
                                  'flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/10 transition',
                                  isChecked && 'border-primary bg-primary/5'
                                )}
                              >
                                {/* Checkbox for merging */}
                                <button
                                  type="button"
                                  onClick={() => toggleChapterSelection(chapter._id)}
                                  className="mt-1 h-5 w-5 flex items-center justify-center border rounded hover:bg-muted"
                                >
                                  {isChecked ? (
                                    <Check className="h-3.5 w-3.5 text-primary stroke-[3]" />
                                  ) : null}
                                </button>

                                {/* Chapter details */}
                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <h4 className="font-bold text-sm truncate">
                                      Chapter {chapter.chapterNumber}: {chapter.title}
                                    </h4>
                                    <Badge variant="outline" className="text-[10px] scale-95 shrink-0">
                                      {chapter.audio?.status || 'NONE'}
                                    </Badge>
                                  </div>
                                  <p className="text-xs text-muted-foreground line-clamp-2">
                                    {chapter.text}
                                  </p>

                                  {/* Actions */}
                                  <div className="flex items-center justify-between pt-1 text-xs">
                                    <div className="flex gap-2">
                                      <Button
                                        size="xs"
                                        variant="outline"
                                        className="h-7 text-[11px]"
                                        onClick={() => openEditChapter(chapter)}
                                      >
                                        <Edit className="h-3 w-3 mr-1" /> Edit
                                      </Button>
                                      <Button
                                        size="xs"
                                        variant="outline"
                                        className="h-7 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                                        onClick={() => handleDeleteChapter(chapter._id)}
                                      >
                                        <Trash2 className="h-3 w-3 mr-1" /> Delete
                                      </Button>

                                      {chapter.audio?.status === 'GENERATING' ? (
                                        <Button
                                          size="xs"
                                          variant="outline"
                                          className="h-7 text-[11px]"
                                          disabled
                                        >
                                          <RefreshCw className="h-3 w-3 mr-1 animate-spin" /> Generating...
                                        </Button>
                                      ) : chapter.audio?.status === 'READY' ? (
                                        <Button
                                          size="xs"
                                          variant="outline"
                                          className="h-7 text-[11px] text-green-600 hover:bg-green-50 hover:text-green-700 dark:text-green-400 dark:hover:bg-green-950/20"
                                          onClick={() => router.push(`/player?bookId=${selectedBookId}&chapterId=${chapter._id}`)}
                                        >
                                          <Headphones className="h-3 w-3 mr-1" /> Listen
                                        </Button>
                                      ) : (
                                        <Button
                                          size="xs"
                                          variant="outline"
                                          className="h-7 text-[11px] text-primary hover:bg-primary/5"
                                          onClick={() => setTtsChapterId(chapter._id)}
                                        >
                                          <Sparkles className="h-3 w-3 mr-1" /> TTS
                                        </Button>
                                      )}
                                    </div>
                                    <div className="flex gap-1">
                                      <Button
                                        size="xs"
                                        variant="ghost"
                                        className="h-7 w-7 p-0"
                                        disabled={idx === 0}
                                        onClick={() => handleMoveChapter(idx, 'up')}
                                      >
                                        <ArrowUp className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button
                                        size="xs"
                                        variant="ghost"
                                        className="h-7 w-7 p-0"
                                        disabled={idx === chapters.length - 1}
                                        onClick={() => handleMoveChapter(idx, 'down')}
                                      >
                                        <ArrowDown className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* DIALOG 1: Edit Chapter Modal */}
      {editingChapter && (
        <Dialog open={!!editingChapter} onOpenChange={(open) => !open && setEditingChapter(null)}>
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Edit Chapter {editingChapter.chapterNumber}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleUpdateChapter} className="space-y-4 pt-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Title</label>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Text Content</label>
                <Textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={12}
                  className="font-mono text-xs"
                  required
                />
              </div>
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline" />}>
                  Cancel
                </DialogClose>
                <Button type="submit" disabled={updatingChapter}>
                  {updatingChapter ? 'Updating...' : 'Save Changes'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* DIALOG 2: Merge Chapters Modal */}
      {isMerging && (
        <Dialog open={isMerging} onOpenChange={setIsMerging}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Merge Chapters</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <p className="text-xs text-muted-foreground">
                You are merging the following chapters in order:
              </p>
              <div className="border rounded bg-muted/30 p-2 text-xs space-y-1 font-medium max-h-[120px] overflow-y-auto">
                {selectedChapters
                  .map((id) => chapters.find((c) => c._id === id))
                  .filter(Boolean)
                  .sort((a, b) => (a?.chapterNumber || 0) - (b?.chapterNumber || 0))
                  .map((c) => (
                    <div key={c!._id}>
                      • Chapter {c!.chapterNumber}: {c!.title}
                    </div>
                  ))}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Merged Chapter Title</label>
                <Input
                  placeholder="E.g. Part I: The Merger"
                  value={mergedTitle}
                  onChange={(e) => setMergedTitle(e.target.value)}
                  required
                />
              </div>

              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline" />}>
                  Cancel
                </DialogClose>
                <Button onClick={handleMergeChapters} disabled={mergingChapters || !mergedTitle.trim()}>
                  {mergingChapters ? 'Merging...' : 'Confirm Merge'}
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* DIALOG 3: Quick View / Edit Page OCR Text */}
      {previewPage && (
        <Dialog open={!!previewPage} onOpenChange={(open) => !open && setPreviewPage(null)}>
          <DialogContent className="sm:max-w-3xl max-h-[85vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>Page {previewPage.pageNumber} — OCR Text</DialogTitle>
            </DialogHeader>

            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-hidden min-h-0 py-2">
              {/* Left: Page image */}
              <div className="border rounded-lg bg-muted/20 overflow-hidden flex items-center justify-center h-[250px] md:h-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewPage.imageUrl}
                  alt={`Page ${previewPage.pageNumber}`}
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Right: OCR text editor */}
              <div className="flex flex-col gap-2 h-[250px] md:h-full min-h-0">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  OCR Text
                </label>
                <Textarea
                  value={previewText}
                  onChange={(e) => setPreviewText(e.target.value)}
                  placeholder="No OCR text available yet. You can type or edit text manually..."
                  className="flex-1 resize-none font-mono text-sm leading-relaxed overflow-y-auto"
                />
              </div>
            </div>

            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>
                Close
              </DialogClose>
              <Button
                onClick={handleSavePreviewText}
                disabled={savingPreview || previewText === (previewPage.normalizedText || '')}
              >
                {savingPreview ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* DIALOG 4: TTS Generation & Voice Selection */}
      {ttsChapterId && (
        <Dialog open={!!ttsChapterId} onOpenChange={(open) => !open && setTtsChapterId(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Headphones className="h-5 w-5 text-primary" />
                Generate Chapter Audio
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-3">
              <p className="text-xs text-muted-foreground">
                Select a narrator voice for this chapter. You can listen to a short preview of the voice before generating.
              </p>
              <div className="space-y-2">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Narrator Voice
                </label>
                <div className="flex items-center gap-2">
                  <select
                    className="flex-1 text-xs bg-background border rounded-md px-3 py-2 outline-none h-9"
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                  >
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 w-9 p-0"
                    onClick={() => playVoicePreview(selectedVoice)}
                    title="Preview voice"
                  >
                    {loadingPreview === selectedVoice ? (
                      <Loader2 className="h-4 w-4 text-primary animate-spin" />
                    ) : previewingVoice === selectedVoice ? (
                      <Volume2 className="h-4 w-4 text-primary animate-pulse" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <DialogClose render={<Button type="button" variant="outline" />}>
                Cancel
              </DialogClose>
              <Button
                onClick={() => {
                  if (ttsChapterId) {
                    handleGenerateAudio(ttsChapterId, selectedVoice);
                    setTtsChapterId(null);
                  }
                }}
              >
                Start Generation
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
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
