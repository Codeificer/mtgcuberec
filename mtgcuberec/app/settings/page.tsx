'use client';

import { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  Sun,
  Moon,
  Monitor,
  GalleryVerticalEnd,
  Image as ImageIcon,
  Bell,
  BellOff,
  Globe,
  Lock,
  Eye,
  EyeOff,
  Trash2,
  Download,
  LogOut,
  Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// ── Preference keys stored in localStorage ──────────────────────────────────
const PREF_CUBE_VIEW = 'pref:cube-view';
const PREF_NOTIF_EMAIL = 'pref:notif-email';
const PREF_NOTIF_PUSH = 'pref:notif-push';
const PREF_SHOW_NSFW = 'pref:show-nsfw';
const PREF_DEFAULT_VIS = 'pref:default-visibility';

function useLocalPref<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(fallback);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem(key);
      if (stored !== null) setValue(JSON.parse(stored) as T);
    } catch {}
  }, [key]);

  function set(next: T) {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }

  return [value, set, mounted] as const;
}

// ── Small reusable option button ────────────────────────────────────────────
function OptionButton({
  active,
  onClick,
  icon: Icon,
  label,
  description,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ElementType;
  label: string;
  description?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'relative flex w-full flex-col items-start gap-1.5 rounded-lg border p-4 text-left transition-colors',
        active
          ? 'border-primary bg-primary/5 text-foreground'
          : 'border-border bg-card text-muted-foreground hover:border-muted-foreground/50 hover:text-foreground'
      )}
    >
      {active && (
        <span className="absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-2.5 w-2.5" />
        </span>
      )}
      <Icon className={cn('h-5 w-5', active && 'text-primary')} />
      <span className="text-sm font-medium text-foreground">{label}</span>
      {description && (
        <span className="text-xs leading-snug text-muted-foreground">{description}</span>
      )}
    </button>
  );
}

// ── Section wrapper ──────────────────────────────────────────────────────────
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

// ── Toggle row ───────────────────────────────────────────────────────────────
function ToggleRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="space-y-0.5">
        <Label htmlFor={id} className="cursor-pointer text-sm font-medium">
          {label}
        </Label>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [themeReady, setThemeReady] = useState(false);

  const [cubeView, setCubeView, cvMounted] = useLocalPref<'expanded' | 'condensed'>(
    PREF_CUBE_VIEW,
    'expanded'
  );
  const [notifEmail, setNotifEmail, neMounted] = useLocalPref<boolean>(PREF_NOTIF_EMAIL, true);
  const [notifPush, setNotifPush, npMounted] = useLocalPref<boolean>(PREF_NOTIF_PUSH, false);
  const [showNsfw, setShowNsfw, snMounted] = useLocalPref<boolean>(PREF_SHOW_NSFW, false);
  const [defaultVis, setDefaultVis, dvMounted] = useLocalPref<'PUBLIC' | 'UNLISTED' | 'PRIVATE'>(
    PREF_DEFAULT_VIS,
    'PUBLIC'
  );

  // Redirect unauthenticated
  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/signin');
  }, [status, router]);

  // Suppress theme flicker
  useEffect(() => {
    setThemeReady(true);
  }, []);

  if (status === 'loading' || !themeReady) {
    return (
      <div className="container max-w-2xl space-y-4 py-8">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="container max-w-2xl py-8">
      <div className="mb-8">
        <h1 className="mb-1 text-3xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your preferences and account options.
        </p>
      </div>

      <div className="space-y-6">
        {/* ── Appearance ─────────────────────────────────────────────────── */}
        <Section title="Appearance" description="Choose how CubeRec looks on your device.">
          <div className="grid grid-cols-3 gap-3">
            <OptionButton
              active={theme === 'light'}
              onClick={() => setTheme('light')}
              icon={Sun}
              label="Light"
              description="Always light"
            />
            <OptionButton
              active={theme === 'dark'}
              onClick={() => setTheme('dark')}
              icon={Moon}
              label="Dark"
              description="Always dark"
            />
            <OptionButton
              active={theme === 'system'}
              onClick={() => setTheme('system')}
              icon={Monitor}
              label="System"
              description="Follows your OS"
            />
          </div>
        </Section>

        {/* ── Cube display ───────────────────────────────────────────────── */}
        <Section
          title="Cube Display"
          description="Default card style shown on the Cubes browse page."
        >
          {cvMounted && (
            <div className="grid grid-cols-2 gap-3">
              <OptionButton
                active={cubeView === 'expanded'}
                onClick={() => setCubeView('expanded')}
                icon={GalleryVerticalEnd}
                label="Expanded"
                description="Stacked card with image banner and description"
              />
              <OptionButton
                active={cubeView === 'condensed'}
                onClick={() => setCubeView('condensed')}
                icon={ImageIcon}
                label="Image tile"
                description="Cover image fills the card with text overlay"
              />
            </div>
          )}
        </Section>

        {/* ── Default cube visibility ─────────────────────────────────────── */}
        <Section
          title="Default Cube Visibility"
          description="New cubes you create will use this visibility setting by default."
        >
          {dvMounted && (
            <div className="grid grid-cols-3 gap-3">
              <OptionButton
                active={defaultVis === 'PUBLIC'}
                onClick={() => setDefaultVis('PUBLIC')}
                icon={Globe}
                label="Public"
                description="Anyone can view"
              />
              <OptionButton
                active={defaultVis === 'UNLISTED'}
                onClick={() => setDefaultVis('UNLISTED')}
                icon={Eye}
                label="Unlisted"
                description="Only via link"
              />
              <OptionButton
                active={defaultVis === 'PRIVATE'}
                onClick={() => setDefaultVis('PRIVATE')}
                icon={Lock}
                label="Private"
                description="Only you"
              />
            </div>
          )}
        </Section>

        {/* ── Notifications ──────────────────────────────────────────────── */}
        <Section title="Notifications" description="Choose which notifications you receive.">
          {neMounted && npMounted && (
            <div className="divide-y">
              <ToggleRow
                id="notif-email"
                label="Email notifications"
                description="Receive updates, new comments, and cube activity by email"
                checked={notifEmail}
                onCheckedChange={setNotifEmail}
              />
              <ToggleRow
                id="notif-push"
                label="Push notifications"
                description="Browser push alerts for real-time events"
                checked={notifPush}
                onCheckedChange={setNotifPush}
              />
              <ToggleRow
                id="notif-favorites"
                label="Favorite activity"
                description="Notify when someone favorites one of your cubes"
                checked={notifEmail}
                onCheckedChange={setNotifEmail}
              />
              <ToggleRow
                id="notif-drafts"
                label="Draft invitations"
                description="Notify when you're invited to join a draft session"
                checked={notifPush}
                onCheckedChange={setNotifPush}
              />
            </div>
          )}
        </Section>

        {/* ── Content preferences ────────────────────────────────────────── */}
        <Section title="Content Preferences" description="Control what content is shown to you.">
          {snMounted && (
            <div className="divide-y">
              <ToggleRow
                id="show-nsfw"
                label="Show mature content"
                description="Display cubes tagged with mature or adult themes"
                checked={showNsfw}
                onCheckedChange={setShowNsfw}
              />
              <ToggleRow
                id="hide-spoilers"
                label="Hide unreleased card spoilers"
                description="Blur cards from sets that haven't officially released yet"
                checked={false}
                onCheckedChange={() => {}}
              />
            </div>
          )}
        </Section>

        {/* ── Privacy ────────────────────────────────────────────────────── */}
        <Section title="Privacy" description="Control your visibility on the platform.">
          <div className="divide-y">
            <ToggleRow
              id="public-profile"
              label="Public profile"
              description="Let other users find and view your profile page"
              checked={true}
              onCheckedChange={() => {}}
            />
            <ToggleRow
              id="show-favorites"
              label="Show favorited cubes"
              description="Display your favorited cubes on your public profile"
              checked={true}
              onCheckedChange={() => {}}
            />
            <ToggleRow
              id="show-activity"
              label="Show recent activity"
              description="Display your recent cube edits and draft history publicly"
              checked={false}
              onCheckedChange={() => {}}
            />
          </div>
        </Section>

        {/* ── Account ────────────────────────────────────────────────────── */}
        <Section title="Account" description="Manage your account and data.">
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium">{session.user?.name}</p>
                <p className="text-xs text-muted-foreground">{session.user?.email}</p>
              </div>
              <Badge variant="outline" className="capitalize">
                {(session.user as any)?.role?.toLowerCase() ?? 'user'}
              </Badge>
            </div>

            <Separator />

            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2"
                onClick={() => router.push('/profile')}
              >
                <Download className="h-4 w-4" />
                Edit profile
              </Button>

              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2 text-muted-foreground"
                disabled
              >
                <Download className="h-4 w-4" />
                Export my data
                <Badge variant="secondary" className="ml-auto text-xs">
                  Coming soon
                </Badge>
              </Button>

              <Separator />

              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2"
                onClick={() => signOut({ callbackUrl: '/' })}
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>

              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2 border-destructive/30 text-destructive hover:border-destructive hover:bg-destructive/5 hover:text-destructive"
                disabled
              >
                <Trash2 className="h-4 w-4" />
                Delete account
                <Badge variant="secondary" className="ml-auto text-xs">
                  Coming soon
                </Badge>
              </Button>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}
