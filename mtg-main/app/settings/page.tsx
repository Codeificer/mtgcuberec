'use client';

import { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { trpc } from '@/lib/trpc/client';
import {
  Sun,
  Moon,
  Monitor,
  GalleryVerticalEnd,
  Image as ImageIcon,
  Globe,
  Lock,
  Eye,
  Trash2,
  Download,
  LogOut,
  Check,
  AlertTriangle,
  FileJson,
  ChevronDown,
  ChevronUp,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { isMtgCategoryAllowed } from '@/lib/cookie-consent';
import { CookieSettingsButton } from '@/components/cookie-consent-banner';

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
    if (!isMtgCategoryAllowed('functional')) return;
    try {
      const stored = localStorage.getItem(key);
      if (stored !== null) setValue(JSON.parse(stored) as T);
    } catch {}
  }, [key]);

  function set(next: T) {
    setValue(next);
    if (!isMtgCategoryAllowed('functional')) return;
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

// ── Privacy section (needs tRPC, extracted to avoid top-level hook issues) ───
function PrivacySection() {
  const { data: profileData, isLoading: loadingProfile } = trpc.users.getProfilePublic.useQuery();
  const setProfilePublic = trpc.users.setProfilePublic.useMutation();

  const { data: favData, isLoading: loadingFav } = trpc.users.getShowFavorites.useQuery();
  const setShowFavoritesMutation = trpc.users.setShowFavorites.useMutation();

  const { data: activityData, isLoading: loadingActivity } = trpc.users.getShowActivity.useQuery();
  const setShowActivityMutation = trpc.users.setShowActivity.useMutation();

  return (
    <Section
      title="Privacy"
      description="Control your public visibility and this browser's data choices."
    >
      <div className="divide-y">
        <ToggleRow
          id="public-profile"
          label="Public profile"
          description="Allow others to view your profile page"
          checked={loadingProfile ? true : (profileData?.public ?? true)}
          onCheckedChange={(v) => setProfilePublic.mutate({ public: v })}
        />
        <ToggleRow
          id="show-favorites"
          label="Show favorited cubes"
          description="Display your favorited cubes on your public profile"
          checked={loadingFav ? true : (favData?.show ?? true)}
          onCheckedChange={(v) => setShowFavoritesMutation.mutate({ show: v })}
        />
        <ToggleRow
          id="show-activity"
          label="Show recent activity"
          description="Display your recent cube edits and draft history publicly"
          checked={loadingActivity ? false : (activityData?.show ?? false)}
          onCheckedChange={(v) => setShowActivityMutation.mutate({ show: v })}
        />
      </div>
      <Separator className="my-4" />
      <div className="space-y-2">
        <p className="text-xs leading-5 text-muted-foreground">
          Cookie and browser-storage choices apply to this browser independently of your account
          profile.
        </p>
        <CookieSettingsButton
          className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          style={{ color: 'var(--cr-foreground)' }}
        >
          Manage privacy choices
        </CookieSettingsButton>
      </div>
    </Section>
  );
}

// ── Export data section ───────────────────────────────────────────────────────
function ExportSection() {
  const { toast } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [triggered, setTriggered] = useState(false);

  const { data, isLoading } = trpc.users.exportData.useQuery(undefined, {
    enabled: triggered,
  });

  function handleExport() {
    if (!triggered) {
      setTriggered(true);
      setExpanded(true);
    } else {
      setExpanded((v) => !v);
    }
  }

  function handleDownload() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cuberec-export-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Export downloaded' });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2"
          onClick={handleExport}
          disabled={isLoading}
        >
          <FileJson className="h-4 w-4" />
          {isLoading ? 'Loading your data…' : 'Export my data'}
          {triggered &&
            (expanded ? (
              <ChevronUp className="ml-auto h-4 w-4" />
            ) : (
              <ChevronDown className="ml-auto h-4 w-4" />
            ))}
        </Button>
      </div>

      {triggered && expanded && (
        <div className="space-y-3 rounded-lg border bg-muted/40 p-4 text-sm">
          {isLoading ? (
            <p className="text-muted-foreground">Loading your data…</p>
          ) : data ? (
            <>
              <p className="font-medium">Your data on CubeRec:</p>
              <ul className="space-y-1 text-muted-foreground">
                <li>
                  👤 Profile: {data.profile?.name ?? 'Anonymous'} (
                  {data.profile?.email ?? 'no email'})
                </li>
                <li>📦 Cubes: {data.cubes.length}</li>
                <li>🃏 Saved decks: {data.savedDecks.length}</li>
                <li>⚔️ Draft participations: {data.draftHistory.length}</li>
                <li>❤️ Favorited cubes: {data.favoritedCubes.length}</li>
                <li>💡 Inspiration boards: {data.inspirationBoards.length}</li>
              </ul>
              <Button size="sm" onClick={handleDownload} className="w-full">
                <Download className="mr-2 h-4 w-4" />
                Download as JSON
              </Button>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}

// ── Delete account dialog ────────────────────────────────────────────────────
function DeleteAccountDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { toast } = useToast();
  const [confirmation, setConfirmation] = useState('');
  const [removeAvatar, setRemoveAvatar] = useState(true);

  const deleteAccount = trpc.users.deleteAccount.useMutation({
    onSuccess: async () => {
      toast({ title: 'Account anonymised', description: 'You have been signed out.' });
      // Force full page reload / sign out
      window.location.href = '/api/auth/signout?callbackUrl=/';
    },
    onError: (e) => {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    },
  });

  function handleConfirm() {
    if (confirmation !== 'DELETE') return;
    deleteAccount.mutate({ confirmation: 'DELETE', removeAvatar });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Delete account
          </DialogTitle>
          <DialogDescription>
            This will permanently remove your personal information (name, email, phone, avatar, bio)
            from the platform. Your cubes, decks, blog posts and drafts will remain on the site but
            will appear as posted by <strong>Anonymous</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <strong>What will be removed:</strong>
            <ul className="mt-1 list-inside list-disc space-y-0.5 text-muted-foreground">
              <li>Your name, email address, phone number</li>
              <li>Your profile bio and public profile</li>
              <li>All active login sessions</li>
              {removeAvatar && <li>Your profile picture</li>}
            </ul>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Remove profile picture</p>
              <p className="text-xs text-muted-foreground">Clears your avatar image</p>
            </div>
            <Switch checked={removeAvatar} onCheckedChange={setRemoveAvatar} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="delete-confirm" className="text-sm">
              Type <strong>DELETE</strong> to confirm
            </Label>
            <Input
              id="delete-confirm"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder="DELETE"
              className="font-mono"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={confirmation !== 'DELETE' || deleteAccount.isLoading}
            onClick={handleConfirm}
          >
            {deleteAccount.isLoading ? 'Processing…' : 'Delete my account'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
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
  const [deleteOpen, setDeleteOpen] = useState(false);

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
          {/* Link to advanced theme editor */}
          <div
            className="mt-3 flex items-center justify-between rounded-lg border p-3"
            style={{ borderColor: 'var(--cr-border)', backgroundColor: 'var(--cr-surface-hover)' }}
          >
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--cr-foreground)' }}>
                Advanced Appearance
              </p>
              <p className="text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
                Customize colors, radius, typography &amp; more
              </p>
            </div>
            <a
              href="/settings/appearance"
              className="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor: 'var(--cr-primary)',
                color: 'var(--cr-primary-foreground)',
              }}
            >
              Open Editor →
            </a>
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
        <PrivacySection />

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
                <User className="h-4 w-4" />
                Edit profile
              </Button>

              {/* ── Export data ──────────────────────────────────────────── */}
              <ExportSection />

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
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                Delete account
              </Button>
            </div>
          </div>
        </Section>
      </div>

      <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} />
    </div>
  );
}
