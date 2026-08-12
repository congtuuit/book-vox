'use client';

import * as React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Headphones,
  Volume2,
  VolumeX,
  Menu,
  RefreshCw,
  SlidersHorizontal,
  X,
  Music,
  Check,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { toast } from '@/components/ui/toast';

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
  audio: {
    status: 'NONE' | 'GENERATING' | 'READY' | 'FAILED';
    duration?: number;
    voice?: string;
  };
}

interface Voice {
  id: string;
  name: string;
  gender: string;
}

function PlayerContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const bookId = searchParams.get('bookId');
  const initialChapterId = searchParams.get('chapterId');

  const [book, setBook] = React.useState<Book | null>(null);
  const [chapters, setChapters] = React.useState<Chapter[]>([]);
  const [currentChapter, setCurrentChapter] = React.useState<Chapter | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  // Audio State
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [duration, setDuration] = React.useState(0);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [playbackSpeed, setPlaybackSpeed] = React.useState(1.0);
  const [volume, setVolume] = React.useState(1.0);
  const [isMuted, setIsMuted] = React.useState(false);

  // UI State
  const [isChaptersOpen, setIsChaptersOpen] = React.useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [voices, setVoices] = React.useState<Voice[]>([]);
  const [selectedVoice, setSelectedVoice] = React.useState('alloy');
  const [isGeneratingAudio, setIsGeneratingAudio] = React.useState(false);
  const [previewingVoice, setPreviewingVoice] = React.useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = React.useState<string | null>(null);
  const previewAudioRef = React.useRef<HTMLAudioElement | null>(null);

  // Playback Progress saving Ref
  const lastSavedTimeRef = React.useRef<number>(0);

  // 1. Fetch Book & Chapters
  React.useEffect(() => {
    if (!bookId) {
      setError('Book ID is required');
      setLoading(false);
      return;
    }

    async function loadBookData() {
      try {
        setLoading(true);
        // Fetch book info
        const bookRes = await fetch(`/api/books/${bookId}`);
        if (!bookRes.ok) throw new Error('Book not found');
        const bookData = await bookRes.json();
        setBook(bookData.data);

        // Fetch chapters
        const chaptersRes = await fetch(`/api/chapters?bookId=${bookId}`);
        if (!chaptersRes.ok) throw new Error('Failed to load chapters');
        const chaptersData = await chaptersRes.json();
        const chaptersList = chaptersData.data || [];
        setChapters(chaptersList);

        // Set initial chapter
        let selectChapter = chaptersList[0] || null;
        if (initialChapterId) {
          selectChapter = chaptersList.find((c: Chapter) => c._id === initialChapterId) || selectChapter;
        }
        setCurrentChapter(selectChapter);

        // Fetch voices
        const voicesRes = await fetch(`/api/tts/voices?lang=${bookData.data.language}`);
        if (voicesRes.ok) {
          const voicesData = await voicesRes.json();
          setVoices(voicesData.data || []);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred loading the player');
      } finally {
        setLoading(false);
      }
    }

    loadBookData();
  }, [bookId, initialChapterId]);

  // 2. Fetch Playback Progress once current chapter changes
  React.useEffect(() => {
    const activeChapter = currentChapter;
    if (!bookId || !activeChapter) return;

    async function fetchProgress() {
      try {
        const res = await fetch(`/api/playback?bookId=${bookId}`);
        if (res.ok) {
          const progressData = await res.json();
          const progress = progressData.data;
          // Only restore if it matches the current chapter
          if (progress && activeChapter && progress.chapterId === activeChapter._id && audioRef.current) {
            audioRef.current.currentTime = progress.positionSeconds;
            setCurrentTime(progress.positionSeconds);
            lastSavedTimeRef.current = progress.positionSeconds;
          }
        }
      } catch (err) {
        console.error('Failed to load playback progress:', err);
      }
    }

    fetchProgress();

    // Set voice from chapter metadata if available
    if (activeChapter.audio?.voice) {
      setSelectedVoice(activeChapter.audio.voice);
    }
  }, [bookId, currentChapter]);

  // Auto-validate selected voice against available voices (e.g. after provider switch)
  React.useEffect(() => {
    if (voices.length > 0 && !voices.some((v) => v.id === selectedVoice)) {
      setSelectedVoice(voices[0].id);
    }
  }, [voices, selectedVoice]);

  // Cleanup preview audio on unmount
  React.useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  // 3. Keep audio element synchronized with speed, volume, mute
  React.useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.playbackRate = playbackSpeed;
  }, [playbackSpeed, currentChapter]);

  React.useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  // 4. Save progress API helper
  const saveProgressToServer = React.useCallback(
    async (timeToSave: number, trackDuration: number) => {
      if (!bookId || !currentChapter) return;
      try {
        await fetch('/api/playback', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            bookId,
            chapterId: currentChapter._id,
            positionSeconds: Math.floor(timeToSave),
            durationSeconds: Math.floor(trackDuration),
          }),
        });
        lastSavedTimeRef.current = timeToSave;
      } catch (err) {
        console.error('Failed to auto-save playback progress:', err);
      }
    },
    [bookId, currentChapter]
  );

  // 5. Auto-save progress periodically (every 5 seconds)
  React.useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      if (audioRef.current) {
        const current = audioRef.current.currentTime;
        const dur = audioRef.current.duration || duration;
        // Save if playhead moved more than 2 seconds since last save
        if (Math.abs(current - lastSavedTimeRef.current) > 2) {
          saveProgressToServer(current, dur);
        }
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [isPlaying, duration, saveProgressToServer]);

  // 6. Handle page close/unload or unmount save
  React.useEffect(() => {
    return () => {
      if (audioRef.current) {
        const current = audioRef.current.currentTime;
        const dur = audioRef.current.duration;
        if (currentChapter && current > 0 && dur > 0) {
          // Fire-and-forget save on unmount
          navigator.sendBeacon(
            '/api/playback',
            JSON.stringify({
              bookId,
              chapterId: currentChapter._id,
              positionSeconds: Math.floor(current),
              durationSeconds: Math.floor(dur),
            })
          );
        }
      }
    };
  }, [bookId, currentChapter]);

  // 7. Handle audio ended event (auto-advance)
  const handleAudioEnded = React.useCallback(() => {
    setIsPlaying(false);
    if (!currentChapter || chapters.length === 0) return;

    // Save final completion progress
    saveProgressToServer(duration, duration);

    // Find next chapter
    const currentIndex = chapters.findIndex((c) => c._id === currentChapter._id);
    if (currentIndex !== -1 && currentIndex < chapters.length - 1) {
      const nextChapter = chapters[currentIndex + 1];
      // Only advance if next chapter has audio
      if (nextChapter.audio.status === 'READY') {
        setCurrentChapter(nextChapter);
        // Update URL query param silently
        router.replace(`/player?bookId=${bookId}&chapterId=${nextChapter._id}`);
        // Play next chapter automatically
        setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.play().then(() => setIsPlaying(true));
          }
        }, 300);
      }
    }
  }, [chapters, currentChapter, duration, bookId, router, saveProgressToServer]);

  // Play / Pause Toggle
  const togglePlay = () => {
    if (!audioRef.current || !currentChapter) return;
    if (currentChapter.audio.status !== 'READY') return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      saveProgressToServer(audioRef.current.currentTime, audioRef.current.duration || duration);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => console.error('Playback failed:', err));
    }
  };

  // Jump forwards/backwards 15 seconds
  const jumpAudio = (seconds: number) => {
    if (!audioRef.current) return;
    let newTime = audioRef.current.currentTime + seconds;
    if (newTime < 0) newTime = 0;
    if (newTime > duration) newTime = duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  // Handle Seek Slider
  const handleSeek = (value: number | readonly number[]) => {
    if (!audioRef.current) return;
    const seekTime = Array.isArray(value) ? value[0] : value;
    audioRef.current.currentTime = seekTime;
    setCurrentTime(seekTime);
  };

  // Play next or previous chapter manually
  const navigateChapter = (direction: 'prev' | 'next') => {
    if (!currentChapter || chapters.length === 0) return;
    const currentIndex = chapters.findIndex((c) => c._id === currentChapter._id);
    if (currentIndex === -1) return;

    let targetChapter: Chapter | null = null;
    if (direction === 'prev' && currentIndex > 0) {
      targetChapter = chapters[currentIndex - 1];
    } else if (direction === 'next' && currentIndex < chapters.length - 1) {
      targetChapter = chapters[currentIndex + 1];
    }

    if (targetChapter) {
      // Save current chapter progress before switching
      if (audioRef.current) {
        saveProgressToServer(audioRef.current.currentTime, audioRef.current.duration || duration);
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setCurrentChapter(targetChapter);
      router.replace(`/player?bookId=${bookId}&chapterId=${targetChapter._id}`);
    }
  };

  // Trigger TTS Audio Generation
  const triggerAudioGeneration = async () => {
    if (!bookId || !currentChapter) return;

    try {
      setIsGeneratingAudio(true);
      const res = await fetch(`/api/books/${bookId}/chapters/${currentChapter._id}/audio`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ voice: selectedVoice }),
      });

      if (!res.ok) throw new Error('Failed to start audio generation');

      const data = await res.json();
      // Update local status to GENERATING
      setCurrentChapter({
        ...currentChapter,
        audio: {
          ...currentChapter.audio,
          status: 'GENERATING',
        },
      });

      // Poll chapter API until READY or FAILED
      const pollInterval = setInterval(async () => {
        try {
          const checkRes = await fetch(`/api/chapters/${currentChapter._id}`);
          if (checkRes.ok) {
            const checkData = await checkRes.json();
            const updatedCh = checkData.data;

            if (updatedCh.audio.status === 'READY') {
              clearInterval(pollInterval);
              setIsGeneratingAudio(false);
              // Update chapters list and current chapter
              setChapters((prev) => prev.map((c) => (c._id === updatedCh._id ? updatedCh : c)));
              setCurrentChapter(updatedCh);
            } else if (updatedCh.audio.status === 'FAILED') {
              clearInterval(pollInterval);
              setIsGeneratingAudio(false);
              setCurrentChapter(updatedCh);
              alert('Audio generation failed. Please try again or change voice.');
            }
          }
        } catch (err) {
          console.error('Error polling chapter status:', err);
        }
      }, 3000);
    } catch (err) {
      console.error(err);
      setIsGeneratingAudio(false);
      alert('Failed to start audio generation. Check server connection.');
    }
  };

  // Voice Preview — play a short TTS sample for a given voice
  const playVoicePreview = (voiceId: string) => {
    // Toggle off if already previewing or loading this voice
    if (previewingVoice === voiceId || loadingPreview === voiceId) {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      setPreviewingVoice(null);
      setLoadingPreview(null);
      return;
    }

    // Stop any existing preview
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }

    // Pause main playback if playing
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }

    setLoadingPreview(voiceId);

    fetch(`/api/tts/preview?voice=${encodeURIComponent(voiceId)}&lang=${book?.language || 'en'}`)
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

  // Formats seconds into MM:SS format
  const formatTime = (time: number) => {
    if (isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  if (loading) {
    return (
      <div className="flex flex-col h-screen max-w-md mx-auto bg-background px-6 py-8 justify-between">
        <Skeleton className="h-6 w-24" />
        <div className="flex flex-col items-center justify-center flex-1 space-y-6 my-8">
          <Skeleton className="w-64 h-64 rounded-2xl shadow-xl" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-2 w-full" />
          <div className="flex justify-around items-center">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-14 w-14 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !book || !currentChapter) {
    return (
      <div className="container max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-bold">Player Error</h2>
        <p className="text-muted-foreground">{error || 'Chapter details not found'}</p>
        <Link href="/library" className="block text-primary underline">
          Back to Library
        </Link>
      </div>
    );
  }

  const hasAudio = currentChapter.audio.status === 'READY';
  const isGenerating = currentChapter.audio.status === 'GENERATING' || isGeneratingAudio;
  const isFailed = currentChapter.audio.status === 'FAILED';
  const audioSource = `/api/books/${bookId}/chapters/${currentChapter._id}/audio`;

  const currentIndex = chapters.findIndex((c) => c._id === currentChapter._id);
  const hasPrevious = currentIndex > 0;
  const hasNext = currentIndex < chapters.length - 1;

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-background text-foreground justify-between py-6 px-4 relative overflow-hidden select-none">
      {/* 1. Header Bar */}
      <div className="flex items-center justify-between z-10">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            // Save progress before navigating back
            if (audioRef.current) {
              saveProgressToServer(audioRef.current.currentTime, audioRef.current.duration || duration);
            }
            router.push(`/books/${bookId}`);
          }}
        >
          <ChevronLeft className="h-6 w-6" />
        </Button>
        <div className="text-center flex-1 mx-2">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">
            Now Playing
          </p>
          <h2 className="text-xs font-bold truncate max-w-[200px] mx-auto">{book.title}</h2>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setIsChaptersOpen(true)}>
          <Menu className="h-6 w-6" />
        </Button>
      </div>

      {/* 2. Cover / Artwork Section */}
      <div className="flex flex-col items-center justify-center flex-1 py-4 z-10">
        <div className="w-56 h-56 md:w-64 md:h-64 rounded-2xl bg-gradient-to-br from-primary/10 to-primary/30 flex items-center justify-center shadow-2xl border border-primary/20 transition-all hover:scale-105 relative overflow-hidden">
          <div className="absolute inset-0 bg-primary/5 backdrop-blur-sm opacity-50" />
          <Headphones className="h-28 w-28 text-primary opacity-80 z-10" />
        </div>

        <div className="text-center mt-6 px-4 space-y-2 z-10 w-full">
          <h3 className="text-xl font-bold tracking-tight line-clamp-1">{currentChapter.title}</h3>
          <p className="text-sm text-muted-foreground line-clamp-1">
            {book.author || 'Unknown Author'} • Chapter {currentChapter.chapterNumber} of {chapters.length}
          </p>
        </div>
      </div>

      {/* 3. Audio Info / Generation Panel */}
      <div className="px-2 pb-2 text-center z-10">
        {!hasAudio && (
          <Card className="border-dashed bg-muted/30">
            <CardContent className="p-4 space-y-3 flex flex-col items-center justify-center">
              {isGenerating ? (
                <>
                  <RefreshCw className="h-8 w-8 text-primary animate-spin" />
                  <p className="text-xs font-medium animate-pulse">Generating Audiobook file...</p>
                  <p className="text-[10px] text-muted-foreground">This may take a few minutes depending on text length.</p>
                </>
              ) : (
                <>
                  <Music className="h-8 w-8 text-muted-foreground" />
                  <p className="text-xs font-semibold text-muted-foreground">
                    {isFailed ? 'Audio generation failed' : 'No audiobook generated for this chapter'}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap justify-center w-full max-w-[280px]">
                    <select
                      className="text-xs bg-background border rounded px-2 py-1 outline-none flex-1 max-w-[120px]"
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
                      size="sm"
                      variant="outline"
                      className="px-2 w-9 h-9 flex items-center justify-center"
                      onClick={() => playVoicePreview(selectedVoice)}
                      title="Preview voice"
                    >
                      {loadingPreview === selectedVoice ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      ) : previewingVoice === selectedVoice ? (
                        <Volume2 className="h-4 w-4 animate-pulse text-primary" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </Button>
                    <Button size="sm" onClick={triggerAudioGeneration}>
                      Generate Audio
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* 4. Controls / Playback Interface */}
      <div className="space-y-6 z-10">
        {/* Progress bar */}
        <div className="space-y-1">
          <Slider
            value={[currentTime]}
            max={duration || currentChapter.audio.duration || 100}
            step={1}
            onValueChange={handleSeek}
            disabled={!hasAudio}
            className={cn("w-full", !hasAudio && "opacity-50")}
          />
          <div className="flex justify-between text-[11px] text-muted-foreground px-1 font-mono">
            <span>{formatTime(currentTime)}</span>
            <span>-{formatTime((duration || currentChapter.audio.duration || 0) - currentTime)}</span>
          </div>
        </div>

        {/* Buttons Controls */}
        <div className="flex items-center justify-between px-2">
          {/* Settings Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsSettingsOpen(true)}
            disabled={!hasAudio}
            className="text-muted-foreground hover:text-foreground"
          >
            <SlidersHorizontal className="h-5 w-5" />
          </Button>

          {/* Controls Cluster */}
          <div className="flex items-center gap-6">
            {/* Skip Previous Chapter */}
            <Button
              variant="ghost"
              size="icon"
              disabled={!hasPrevious}
              onClick={() => navigateChapter('prev')}
              className="text-muted-foreground hover:text-foreground"
            >
              <SkipBack className="h-6 w-6" />
            </Button>

            {/* Jump Backward 15s */}
            <Button
              variant="ghost"
              size="icon"
              disabled={!hasAudio}
              onClick={() => jumpAudio(-15)}
              className="text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-6 w-6" />
            </Button>

            {/* Large Play/Pause Toggle */}
            <Button
              size="icon"
              className={cn(
                "h-16 w-16 rounded-full shadow-lg transition-transform active:scale-95",
                hasAudio
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              )}
              onClick={togglePlay}
              disabled={!hasAudio}
            >
              {isPlaying ? (
                <Pause className="h-8 w-8 fill-current" />
              ) : (
                <Play className="h-8 w-8 fill-current translate-x-0.5" />
              )}
            </Button>

            {/* Jump Forward 15s */}
            <Button
              variant="ghost"
              size="icon"
              disabled={!hasAudio}
              onClick={() => jumpAudio(15)}
              className="text-muted-foreground hover:text-foreground"
            >
              <RotateCw className="h-6 w-6" />
            </Button>

            {/* Skip Next Chapter */}
            <Button
              variant="ghost"
              size="icon"
              disabled={!hasNext}
              onClick={() => navigateChapter('next')}
              className="text-muted-foreground hover:text-foreground"
            >
              <SkipForward className="h-6 w-6" />
            </Button>
          </div>

          {/* Mute Toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMuted(!isMuted)}
            disabled={!hasAudio}
            className="text-muted-foreground hover:text-foreground"
          >
            {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Hidden audio element */}
      {hasAudio && (
        <audio
          ref={(el) => {
            audioRef.current = el;
            if (el) {
              // Restore speed setting to audio element
              el.playbackRate = playbackSpeed;
            }
          }}
          src={audioSource}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={handleAudioEnded}
          onDurationChange={(e) => setDuration(e.currentTarget.duration)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        />
      )}

      {/* 5. Chapters drawer overlay */}
      <div
        className={cn(
          "absolute inset-0 bg-background/95 backdrop-blur-md z-40 transform transition-transform duration-300 ease-in-out p-6 flex flex-col justify-between",
          isChaptersOpen ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="flex items-center justify-between border-b pb-4">
          <h3 className="text-lg font-bold">Chapters List</h3>
          <Button variant="ghost" size="icon" onClick={() => setIsChaptersOpen(false)}>
            <X className="h-6 w-6" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto my-4 space-y-2 pr-1">
          {chapters.map((ch) => {
            const isCurrent = ch._id === currentChapter._id;
            const hasChAudio = ch.audio.status === 'READY';
            return (
              <div
                key={ch._id}
                onClick={() => {
                  if (hasChAudio) {
                    setIsChaptersOpen(false);
                    // Switch to this chapter
                    setCurrentChapter(ch);
                    router.replace(`/player?bookId=${bookId}&chapterId=${ch._id}`);
                  }
                }}
                className={cn(
                  "p-3 rounded-lg border flex items-center justify-between transition-colors",
                  isCurrent ? "border-primary bg-primary/5" : "border-muted hover:bg-muted/40",
                  hasChAudio ? "cursor-pointer" : "opacity-60 cursor-not-allowed"
                )}
              >
                <div className="flex-1 min-w-0 pr-2">
                  <p className={cn("text-sm font-semibold truncate", isCurrent && "text-primary")}>
                    Ch {ch.chapterNumber}: {ch.title}
                  </p>
                  {ch.audio.duration && (
                    <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      Duration: {formatTime(ch.audio.duration)}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {ch.audio.status === 'GENERATING' && (
                    <Badge variant="outline" className="animate-pulse py-0.5 px-1.5 text-[9px]">
                      Generating
                    </Badge>
                  )}
                  {ch.audio.status === 'READY' && isCurrent && (
                    <Badge className="py-0.5 px-1.5 text-[9px]">Playing</Badge>
                  )}
                  {ch.audio.status === 'READY' && !isCurrent && (
                    <Badge variant="secondary" className="py-0.5 px-1.5 text-[9px]">Ready</Badge>
                  )}
                  {ch.audio.status === 'NONE' && (
                    <Badge variant="outline" className="py-0.5 px-1.5 text-[9px]">No Audio</Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <Button className="w-full" onClick={() => setIsChaptersOpen(false)}>
          Close
        </Button>
      </div>

      {/* 6. Settings / Voice select drawer overlay */}
      <div
        className={cn(
          "absolute inset-0 bg-background/95 backdrop-blur-md z-40 transform transition-transform duration-300 ease-in-out p-6 flex flex-col justify-between",
          isSettingsOpen ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="flex items-center justify-between border-b pb-4">
          <h3 className="text-lg font-bold">Playback Settings</h3>
          <Button variant="ghost" size="icon" onClick={() => setIsSettingsOpen(false)}>
            <X className="h-6 w-6" />
          </Button>
        </div>

        <div className="flex-1 space-y-6 my-6 overflow-y-auto">
          {/* Speed Selector */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Playback Speed</h4>
            <div className="grid grid-cols-5 gap-2">
              {[0.8, 1.0, 1.25, 1.5, 2.0].map((speed) => (
                <Button
                  key={speed}
                  variant={playbackSpeed === speed ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPlaybackSpeed(speed)}
                  className="font-mono text-xs py-1"
                >
                  {speed}x
                </Button>
              ))}
            </div>
          </div>

          {/* Voice Changer (Regenerate) */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Narrator Voice</h4>
            <p className="text-[11px] text-muted-foreground">
              Select a different voice and click regenerate to synthesize the current chapter audio with the new voice.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {voices.map((voice) => {
                const isSelected = selectedVoice === voice.id;
                const isPreviewing = previewingVoice === voice.id;
                return (
                  <Button
                    key={voice.id}
                    variant={isSelected ? "default" : "outline"}
                    size="sm"
                    className="justify-between text-xs font-medium pr-1.5 pl-3 relative"
                    onClick={() => setSelectedVoice(voice.id)}
                  >
                    <span className="truncate mr-1 max-w-[100px]">{voice.name}</span>
                    <div className="flex items-center gap-1.5">
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                      <span
                        className="p-1 hover:bg-black/10 dark:hover:bg-white/10 rounded transition-colors cursor-pointer flex items-center justify-center min-w-[22px] min-h-[22px]"
                        onClick={(e) => {
                          e.stopPropagation(); // Prevent selecting the voice when clicking preview
                          playVoicePreview(voice.id);
                        }}
                        title="Preview voice"
                      >
                        {loadingPreview === voice.id ? (
                          <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />
                        ) : isPreviewing ? (
                          <Volume2 className="h-3.5 w-3.5 text-primary animate-pulse" />
                        ) : (
                          <Play className="h-3.5 w-3.5 opacity-60 hover:opacity-100" />
                        )}
                      </span>
                    </div>
                  </Button>
                );
              })}
            </div>
            {selectedVoice !== currentChapter.audio.voice && hasAudio && (
              <Button
                variant="secondary"
                size="sm"
                className="w-full mt-2"
                onClick={async () => {
                  setIsSettingsOpen(false);
                  await triggerAudioGeneration();
                }}
              >
                Regenerate with {voices.find((v) => v.id === selectedVoice)?.name || selectedVoice}
              </Button>
            )}
          </div>

          {/* Volume Control */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Volume</h4>
            <div className="flex items-center gap-3">
              <VolumeX className="h-4 w-4 text-muted-foreground" />
              <Slider
                value={[isMuted ? 0 : volume * 100]}
                max={100}
                onValueChange={(val) => {
                  const targetVolume = Array.isArray(val) ? val[0] : val;
                  setVolume(targetVolume / 100);
                  setIsMuted(false);
                }}
                className="flex-1"
              />
              <Volume2 className="h-4 w-4 text-muted-foreground" />
            </div>
          </div>
        </div>

        <Button className="w-full" onClick={() => setIsSettingsOpen(false)}>
          Apply & Close
        </Button>
      </div>
    </div>
  );
}

export default function PlayerPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-background text-foreground">
          <div className="flex flex-col items-center gap-2">
            <RefreshCw className="h-8 w-8 text-primary animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">Loading audio player...</p>
          </div>
        </div>
      }
    >
      <PlayerContent />
    </React.Suspense>
  );
}
