import Link from 'next/link';
import Image from 'next/image';
import { Book, Headphones } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface BookCardProps {
  id: string;
  title: string;
  author?: string;
  coverUrl?: string;
  language: 'en' | 'vi';
  status: 'DRAFT' | 'PROCESSING' | 'READY' | 'ARCHIVED';
  totalChapters?: number;
  progress?: number; // 0-100
  variant?: 'grid' | 'list';
  className?: string;
}

const statusColors = {
  DRAFT: 'bg-gray-500',
  PROCESSING: 'bg-yellow-500',
  READY: 'bg-green-500',
  ARCHIVED: 'bg-gray-400',
};

const languageLabels = {
  en: 'English',
  vi: 'Tiếng Việt',
};

export function BookCard({
  id,
  title,
  author,
  coverUrl,
  language,
  status,
  totalChapters,
  progress,
  variant = 'grid',
  className,
}: BookCardProps) {
  const hasProgress = typeof progress === 'number' && progress > 0;

  if (variant === 'list') {
    return (
      <Link href={`/books/${id}`}>
        <Card
          className={cn(
            'group overflow-hidden transition-all hover:shadow-md hover:bg-muted/30',
            className
          )}
        >
          <CardContent className="p-0">
            <div className="flex items-center gap-4 p-3">
              {/* Thumbnail */}
              <div className="relative w-12 h-16 shrink-0 rounded-md overflow-hidden bg-muted">
                {coverUrl ? (
                  <Image
                    src={coverUrl}
                    alt={title}
                    fill
                    className="object-cover"
                    sizes="48px"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Book className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0 space-y-0.5">
                <h3 className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                  {title}
                </h3>
                {author && (
                  <p className="text-xs text-muted-foreground truncate">{author}</p>
                )}
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-xs text-muted-foreground">{languageLabels[language]}</span>
                  {totalChapters !== undefined && totalChapters > 0 && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Headphones className="h-3 w-3" />
                      <span>{totalChapters} ch.</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Status Badge */}
              <Badge className={cn('text-xs text-white shrink-0', statusColors[status])}>
                {status}
              </Badge>
            </div>

            {/* Progress Bar */}
            {hasProgress && (
              <div className="h-0.5 bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </Link>
    );
  }

  return (
    <Link href={`/books/${id}`}>
      <Card
        className={cn(
          'group overflow-hidden transition-all hover:shadow-lg hover:scale-[1.02]',
          className
        )}
      >
        <CardContent className="p-0">
          {/* Book Cover */}
          <div className="relative aspect-[2/3] bg-muted">
            {coverUrl ? (
              <Image
                src={coverUrl}
                alt={title}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 50vw, 33vw"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <Book className="h-16 w-16 text-muted-foreground" />
              </div>
            )}

            {/* Status Badge */}
            <div className="absolute top-2 right-2">
              <Badge className={cn('text-xs text-white', statusColors[status])}>
                {status}
              </Badge>
            </div>

            {/* Progress Bar */}
            {hasProgress && (
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/20">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>

          {/* Book Info */}
          <div className="p-3 space-y-1">
            <h3 className="font-semibold text-sm line-clamp-2 group-hover:text-primary transition-colors">
              {title}
            </h3>

            {author && (
              <p className="text-xs text-muted-foreground line-clamp-1">{author}</p>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-muted-foreground">{languageLabels[language]}</span>

              {totalChapters !== undefined && totalChapters > 0 && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Headphones className="h-3 w-3" />
                  <span>{totalChapters}</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
