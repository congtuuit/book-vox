'use client';

import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DEMO_USER } from '@/lib/auth/demo-user';
import { toast } from '@/components/ui/toast';
import { Loader2, Sliders, RefreshCw, Key, Database, Globe } from 'lucide-react';

interface TTSConfigData {
  provider: 'openai' | 'gemini' | 'edge';
  model: string;
  hasApiKey: boolean;
}

export default function SettingsPage() {
  const [config, setConfig] = React.useState<TTSConfigData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);

  // Form states
  const [provider, setProvider] = React.useState<'openai' | 'gemini' | 'edge'>('openai');
  const [model, setModel] = React.useState('tts-1');
  const [apiKey, setApiKey] = React.useState('');

  // Fetch current config from DB
  const loadConfig = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/settings/tts');
      if (res.ok) {
        const result = await res.json();
        if (result.success && result.data) {
          setConfig(result.data);
          setProvider(result.data.provider);
          setModel(result.data.model);
        } else {
          setConfig(null);
        }
      }
    } catch (err) {
      console.error('Failed to load TTS configuration', err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadConfig();
  }, []);

  // Update default model when provider changes
  const handleProviderChange = (val: 'openai' | 'gemini' | 'edge') => {
    setProvider(val);
    if (val === 'openai') {
      setModel('tts-1');
    } else if (val === 'gemini') {
      setModel('gemini-2.5-flash-preview-tts');
    } else if (val === 'edge') {
      setModel('default');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);

      const res = await fetch('/api/settings/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          model,
          apiKey: apiKey.trim() || undefined, // Send undefined if empty (keeps existing key on server)
        }),
      });

      const result = await res.json();
      if (res.ok && result.success) {
        setConfig(result.data);
        setApiKey(''); // clear password input field
        toast.add({
          title: 'Configuration saved',
          description: 'TTS settings saved successfully in the database.',
          type: 'success',
        });
      } else {
        toast.add({
          title: 'Failed to save',
          description: result.error || 'Failed to save configuration.',
          type: 'error',
        });
      }
    } catch (err) {
      console.error(err);
      toast.add({
        title: 'Error',
        description: 'Failed to communicate with settings API.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirm('Are you sure you want to reset to environment variables? This will delete the custom database settings.')) {
      return;
    }

    try {
      setResetting(true);
      const res = await fetch('/api/settings/tts', { method: 'DELETE' });
      if (res.ok) {
        setConfig(null);
        setProvider('openai');
        setModel('tts-1');
        setApiKey('');
        toast.add({
          title: 'Configuration reset',
          description: 'Reset to default environment variables.',
          type: 'success',
        });
      }
    } catch (err) {
      console.error(err);
      toast.add({
        title: 'Error',
        description: 'Failed to reset configuration.',
        type: 'error',
      });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="container max-w-2xl mx-auto px-4 py-6 space-y-6 pb-24">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Profile & Settings</h1>
        <p className="text-muted-foreground">Manage your personal BookVox account and voice synthesis engines.</p>
      </div>

      {/* Connection Mode Status Badge */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Sliders className="h-5 w-5 text-primary" />
            TTS Provider Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between border rounded-lg p-3 bg-muted/20">
            <div className="flex items-center gap-3">
              {config ? (
                <Database className="h-5 w-5 text-green-500" />
              ) : (
                <Globe className="h-5 w-5 text-blue-500" />
              )}
              <div>
                <p className="text-sm font-semibold">
                  {config ? 'Database Settings Active' : 'Default Environment Active'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {config
                    ? `Using custom provider: ${config.provider} (${config.model})`
                    : 'Reading connection configuration from .env file'}
                </p>
              </div>
            </div>
            <Badge variant={config ? 'default' : 'secondary'} className="capitalize">
              {config ? 'custom' : 'default'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* TTS Custom Configuration Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Key className="h-5 w-5 text-primary" />
            TTS API Connection Settings
          </CardTitle>
          <CardDescription>
            Configure custom API keys and voice synthesis models. These settings are stored securely in your MongoDB database and override environment files.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              {/* Provider Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium">TTS Provider</label>
                <Select value={provider} onValueChange={(val) => handleProviderChange(val as 'openai' | 'gemini' | 'edge')}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select TTS Provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openai">OpenAI TTS</SelectItem>
                    <SelectItem value="gemini">Gemini 2.5 TTS (Google)</SelectItem>
                    <SelectItem value="edge">Edge TTS (Free, Unlimited)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Model Input */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Model</label>
                <Input
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={
                    provider === 'openai'
                      ? 'tts-1'
                      : provider === 'gemini'
                      ? 'gemini-2.5-flash-preview-tts'
                      : 'default'
                  }
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  {provider === 'openai'
                    ? 'Recommended: tts-1 (fast) or tts-1-hd (high quality)'
                    : provider === 'gemini'
                    ? 'Recommended: gemini-2.5-flash-preview-tts'
                    : 'Recommended: default (Edge online voices)'}
                </p>
              </div>

              {/* API Key */}
              {provider !== 'edge' && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">API Key</label>
                  <Input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={config?.hasApiKey ? '•••••••••••••••• (Saved)' : 'Enter your provider API Key'}
                    required={!config?.hasApiKey}
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <Button type="submit" className="flex-1" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                    </>
                  ) : (
                    'Save Configurations'
                  )}
                </Button>

                {config && (
                  <Button type="button" variant="outline" onClick={handleReset} disabled={resetting}>
                    {resetting ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      'Reset to Env Defaults'
                    )}
                  </Button>
                )}
              </div>
            </form>
          )}
        </CardContent>
      </Card>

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
