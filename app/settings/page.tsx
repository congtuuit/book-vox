'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { DEMO_USER } from '@/lib/auth/demo-user';

export default function SettingsPage() {
  return (
    <div className="container max-w-2xl mx-auto px-4 py-6 space-y-6 pb-24">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Profile & Settings</h1>
        <p className="text-muted-foreground">Manage your personal BookVox account.</p>
      </div>

      {/* User Info Card */}
      <Card>
        <CardHeader>
          <CardTitle>Account Details</CardTitle>
          <CardDescription>Personal user profile context.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Name</span>
            <span className="text-sm font-semibold">{DEMO_USER.name}</span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Email</span>
            <span className="text-sm font-semibold">{DEMO_USER.email}</span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">User ID</span>
            <span className="text-sm font-mono text-xs">{DEMO_USER.id}</span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Subscription Plan</span>
            <Badge className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold">
              FREE (MVP Limitless)
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* App Info */}
      <Card>
        <CardHeader>
          <CardTitle>About BookVox</CardTitle>
          <CardDescription>Personal Audiobook Library Creator v0.1.0</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            BookVox is designed to help users convert physical books into digital audiobooks
            using high-accuracy OCR text extraction and text-to-speech voice synthesis.
          </p>
          <p>
            This application utilizes MongoDB for data storage and Cloudflare R2 for storing original scanned images and generated audio files.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
