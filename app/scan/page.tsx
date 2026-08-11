'use client';

import { useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function ScanPagePlaceholder() {
  const searchParams = useSearchParams();
  const bookId = searchParams.get('bookId');
  const tab = searchParams.get('tab');

  return (
    <div className="container max-w-2xl mx-auto px-4 py-6 space-y-6 pb-24">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Scan & Organize</h1>
        <p className="text-muted-foreground">Upload images of physical book pages to process with OCR.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Scanner Placeholder</CardTitle>
          <CardDescription>
            {bookId ? `Book ID Context: ${bookId}` : 'No book selected (will create new book)'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This page is the entry point for the scanner flow. You will be able to:
          </p>
          <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
            <li>Capture book pages with your mobile camera</li>
            <li>Upload multiple photos from your library</li>
            <li>Arrange and reorder pages</li>
            <li>Run OCR to extract text in Vietnamese and English</li>
          </ul>
          {tab && (
            <div className="pt-2">
              <Badge variant="outline">Target Action: {tab}</Badge>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
