'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTheme } from 'next-themes';
import { RotateCcw, Save, Sun, Moon, Upload, X, ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  type FullThemeConfig,
  type ThemeColors,
  type AppearanceConfig,
  type BrandingConfig,
  loadFullThemeConfig,
  saveFullThemeConfig,
  resetFullThemeConfig,
  applyThemeColors,
  applyAppearanceConfig,
  applyBrandingConfig,
  defaultThemeConfig,
} from '@/lib/theme-config';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { cn } from '@/lib/utils';

// ─── Section wrapper ──────────────────────────────────────────────────────────

function EditorSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3
        className="mb-3 text-xs font-semibold uppercase tracking-widest"
        style={{ color: 'var(--cr-foreground-muted)' }}
      >
        {title}
      </h3>
      <div
        className="rounded-cr-lg border p-4"
        style={{
          backgroundColor: 'var(--cr-surface)',
          borderColor: 'var(--cr-border)',
        }}
      >
        {children}
      </div>
    </section>
  );
}

// ─── Color picker row ─────────────────────────────────────────────────────────

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="flex-1 text-sm" style={{ color: 'var(--cr-foreground-secondary)' }}>
        {label}
      </span>
      <div className="flex items-center gap-2">
        <div
          className="h-7 w-7 rounded-cr-sm border"
          style={{
            backgroundColor: value,
            borderColor: 'var(--cr-border-strong)',
          }}
        />
        <input
          type="color"
          value={value.startsWith('#') ? value : '#888888'}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
          aria-label={label}
          title={label}
        />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-28 font-mono text-xs"
          placeholder="#000000"
        />
      </div>
    </div>
  );
}

// ─── Text input row ───────────────────────────────────────────────────────────

function TextRow({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="flex-1 text-sm" style={{ color: 'var(--cr-foreground-secondary)' }}>
        {label}
      </span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 w-44 text-xs"
        placeholder={placeholder}
      />
    </div>
  );
}

// ─── Hero image upload widget ─────────────────────────────────────────────────

/**
 * Renders a theme-aware upload widget for one hero image slot (light or dark).
 * Shows a preview of the current image, a file picker, and a clear button.
 * On file pick it uploads immediately to /api/upload/hero-image and calls
 * onChange with the returned public URL.
 */
function HeroImageUpload({
  label,
  mode,
  value,
  onChange,
}: {
  label: string;
  mode: 'light' | 'dark';
  value: string;
  onChange: (url: string) => void;
}) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Reset error flag whenever the URL changes
  const prevValueRef = useRef(value);
  if (prevValueRef.current !== value) {
    prevValueRef.current = value;
    setImgError(false);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset so the same file can be re-selected after a clear
    e.target.value = '';

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('mode', mode);

      const res = await fetch('/api/upload/hero-image', { method: 'POST', body: fd });
      const data = await res.json();

      if (!res.ok) {
        toast({ title: 'Upload failed', description: data.error ?? 'Unknown error', variant: 'destructive' });
        return;
      }
      onChange(data.url as string);
      toast({ title: `${label} uploaded` });
    } catch {
      toast({ title: 'Upload failed', description: 'Network error', variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  }

  // Decorative background for the preview — light widget on white, dark on navy
  const previewBg = mode === 'dark' ? '#07111D' : '#F7F9F7';

  return (
    <div className="py-3">
      <p className="mb-2 text-sm font-medium" style={{ color: 'var(--cr-foreground-secondary)' }}>
        {label}
      </p>

      {/* Preview */}
      <div
        className="relative mb-3 overflow-hidden rounded-cr-md border"
        style={{
          height: 120,
          backgroundColor: previewBg,
          borderColor: 'var(--cr-border)',
        }}
      >
        {value && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={value}
            src={value}
            alt={label}
            className="h-full w-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5">
            <ImageIcon className="h-6 w-6 opacity-30" style={{ color: mode === 'dark' ? '#F7F8FC' : '#17211F' }} />
            <span className="text-xs opacity-40" style={{ color: mode === 'dark' ? '#F7F8FC' : '#17211F' }}>
              {imgError ? 'Image failed to load' : 'No image set'}
            </span>
          </div>
        )}

        {/* Clear button overlaid top-right when image exists */}
        {value && (
          <button
            onClick={() => onChange('')}
            className="absolute right-2 top-2 rounded-full p-1 transition-opacity hover:opacity-100"
            style={{ backgroundColor: 'rgba(0,0,0,0.55)', color: '#fff', opacity: 0.8 }}
            title="Remove image"
            aria-label={`Remove ${label}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Action row */}
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="gap-1.5"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploading ? 'Uploading…' : value ? 'Replace' : 'Upload'}
        </Button>

        {/* Current URL — read-only, useful for copy/paste */}
        {value && (
          <span
            className="min-w-0 flex-1 truncate font-mono text-xs"
            style={{ color: 'var(--cr-foreground-muted)' }}
            title={value}
          >
            {value}
          </span>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleFileChange}
        aria-label={`Upload ${label}`}
      />
    </div>
  );
}

// ─── Main exported component ──────────────────────────────────────────────────

export function AppearanceEditorInline() {
  useTheme(); // ensure next-themes is mounted
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [config, setConfig] = useState<FullThemeConfig>(defaultThemeConfig);
  const [editingTheme, setEditingTheme] = useState<'light' | 'dark'>('light');

  const editingColors = editingTheme === 'dark' ? config.dark : config.light;

  useEffect(() => {
    setMounted(true);
    setConfig(loadFullThemeConfig());
    const resolved = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    setEditingTheme(resolved);
  }, []);

  const applyLive = useCallback((updated: FullThemeConfig) => {
    const isDark = document.documentElement.classList.contains('dark');
    applyThemeColors(isDark ? updated.dark : updated.light);
    applyAppearanceConfig(updated.appearance);
    applyBrandingConfig(updated.branding);
  }, []);

  function updateColor(key: keyof ThemeColors, value: string) {
    setConfig((prev) => {
      const updated: FullThemeConfig = {
        ...prev,
        [editingTheme]: { ...prev[editingTheme], [key]: value },
      };
      applyLive(updated);
      return updated;
    });
  }

  function updateAppearance(key: keyof AppearanceConfig, value: string) {
    setConfig((prev) => {
      const updated: FullThemeConfig = {
        ...prev,
        appearance: { ...prev.appearance, [key]: value },
      };
      applyLive(updated);
      return updated;
    });
  }

  function updateBranding(key: keyof BrandingConfig, value: string) {
    setConfig((prev) => {
      const updated: FullThemeConfig = {
        ...prev,
        branding: { ...prev.branding, [key]: value },
      };
      applyLive(updated);
      return updated;
    });
  }

  function handleSave() {
    saveFullThemeConfig(config);
    toast({ title: 'Appearance saved' });
  }

  function handleReset() {
    resetFullThemeConfig();
    setConfig(defaultThemeConfig);
    applyThemeColors(editingTheme === 'dark' ? defaultThemeConfig.dark : defaultThemeConfig.light);
    applyAppearanceConfig(defaultThemeConfig.appearance);
    applyBrandingConfig(defaultThemeConfig.branding);
    toast({ title: 'Reset to defaults' });
  }

  if (!mounted) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-cr-lg"
            style={{ backgroundColor: 'var(--cr-surface-hover)' }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5" style={{ color: 'var(--cr-foreground)' }}>
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-cr-lg border p-3"
        style={{
          backgroundColor: 'var(--cr-surface-elevated)',
          borderColor: 'var(--cr-border)',
          boxShadow: 'var(--cr-shadow-sm)',
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium" style={{ color: 'var(--cr-foreground-muted)' }}>
            Editing:
          </span>
          <div
            className="flex overflow-hidden rounded-cr-sm border"
            style={{ borderColor: 'var(--cr-border)' }}
          >
            {(['light', 'dark'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setEditingTheme(t)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors'
                )}
                style={{
                  backgroundColor: editingTheme === t ? 'var(--cr-primary)' : 'transparent',
                  color: editingTheme === t ? 'var(--cr-primary-foreground)' : 'var(--cr-foreground-muted)',
                }}
              >
                {t === 'light' ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          <ThemeSwitcher variant="icon" />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset} className="gap-1.5 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            className="gap-1.5 text-xs"
            style={{
              backgroundColor: 'var(--cr-primary)',
              color: 'var(--cr-primary-foreground)',
            }}
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
        </div>
      </div>

      {/* Brand Colors */}
      <EditorSection title="Brand Colors">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <ColorRow label="Primary" value={editingColors.primary} onChange={(v) => updateColor('primary', v)} />
          <ColorRow label="Primary Hover" value={editingColors.primaryHover} onChange={(v) => updateColor('primaryHover', v)} />
          <ColorRow label="Primary Subtle" value={editingColors.primarySubtle} onChange={(v) => updateColor('primarySubtle', v)} />
          <ColorRow label="Secondary" value={editingColors.secondary} onChange={(v) => updateColor('secondary', v)} />
        </div>
      </EditorSection>

      {/* Surfaces */}
      <EditorSection title="Surfaces">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <ColorRow label="Page Background" value={editingColors.background} onChange={(v) => updateColor('background', v)} />
          <ColorRow label="Background Subtle" value={editingColors.backgroundSubtle} onChange={(v) => updateColor('backgroundSubtle', v)} />
          <ColorRow label="Card / Surface" value={editingColors.surface} onChange={(v) => updateColor('surface', v)} />
          <ColorRow label="Card Hover" value={editingColors.surfaceHover} onChange={(v) => updateColor('surfaceHover', v)} />
          <ColorRow label="Card Border" value={editingColors.cardBorder} onChange={(v) => updateColor('cardBorder', v)} />
          <ColorRow label="Card Hover Border" value={editingColors.cardHoverBorder} onChange={(v) => updateColor('cardHoverBorder', v)} />
        </div>
      </EditorSection>

      {/* Text */}
      <EditorSection title="Text">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <ColorRow label="Primary Text" value={editingColors.foreground} onChange={(v) => updateColor('foreground', v)} />
          <ColorRow label="Secondary Text" value={editingColors.foregroundSecondary} onChange={(v) => updateColor('foregroundSecondary', v)} />
          <ColorRow label="Muted Text" value={editingColors.foregroundMuted} onChange={(v) => updateColor('foregroundMuted', v)} />
        </div>
      </EditorSection>

      {/* Borders */}
      <EditorSection title="Borders">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <ColorRow label="Default Border" value={editingColors.border} onChange={(v) => updateColor('border', v)} />
          <ColorRow label="Strong Border" value={editingColors.borderStrong} onChange={(v) => updateColor('borderStrong', v)} />
        </div>
      </EditorSection>

      {/* Navigation */}
      <EditorSection title="Navigation">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <ColorRow label="Nav Background" value={editingColors.navBackground} onChange={(v) => updateColor('navBackground', v)} />
          <ColorRow label="Nav Text" value={editingColors.navForeground} onChange={(v) => updateColor('navForeground', v)} />
          <ColorRow label="Nav Active" value={editingColors.navActive} onChange={(v) => updateColor('navActive', v)} />
          <ColorRow label="Nav Border" value={editingColors.navBorder} onChange={(v) => updateColor('navBorder', v)} />
        </div>
      </EditorSection>

      {/* Status */}
      <EditorSection title="Status Colors">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <ColorRow label="Success" value={editingColors.success} onChange={(v) => updateColor('success', v)} />
          <ColorRow label="Warning" value={editingColors.warning} onChange={(v) => updateColor('warning', v)} />
          <ColorRow label="Danger" value={editingColors.danger} onChange={(v) => updateColor('danger', v)} />
          <ColorRow label="Favorite" value={editingColors.favorite} onChange={(v) => updateColor('favorite', v)} />
        </div>
      </EditorSection>

      {/* Shape */}
      <EditorSection title="Shape — Border Radius">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <TextRow label="XS" value={config.appearance.radiusXs} onChange={(v) => updateAppearance('radiusXs', v)} placeholder="2px" />
          <TextRow label="SM" value={config.appearance.radiusSm} onChange={(v) => updateAppearance('radiusSm', v)} placeholder="4px" />
          <TextRow label="MD" value={config.appearance.radiusMd} onChange={(v) => updateAppearance('radiusMd', v)} placeholder="8px" />
          <TextRow label="LG (Cards)" value={config.appearance.radiusLg} onChange={(v) => updateAppearance('radiusLg', v)} placeholder="12px" />
          <TextRow label="XL" value={config.appearance.radiusXl} onChange={(v) => updateAppearance('radiusXl', v)} placeholder="16px" />
        </div>
      </EditorSection>

      {/* Typography */}
      <EditorSection title="Typography">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <TextRow label="Font Family" value={config.appearance.fontFamily} onChange={(v) => updateAppearance('fontFamily', v)} placeholder="'Inter', system-ui" />
          <TextRow label="Base Font Size" value={config.appearance.fontSizeBase} onChange={(v) => updateAppearance('fontSizeBase', v)} placeholder="15px" />
        </div>
      </EditorSection>

      {/* Layout */}
      <EditorSection title="Layout">
        <div className="divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <TextRow label="Max Content Width" value={config.appearance.contentMaxWidth} onChange={(v) => updateAppearance('contentMaxWidth', v)} placeholder="1280px" />
          <TextRow label="Page Padding" value={config.appearance.pagePadding} onChange={(v) => updateAppearance('pagePadding', v)} placeholder="24px" />
          <TextRow label="Card Gap" value={config.appearance.cardGap} onChange={(v) => updateAppearance('cardGap', v)} placeholder="20px" />
        </div>
      </EditorSection>

      {/* Branding */}
      <EditorSection title="Branding — Hero Images">
        <p className="mb-3 text-xs" style={{ color: 'var(--cr-foreground-muted)' }}>
          Upload artwork for the dashboard hero. Leave blank to use the default gradient background.
          Images are stored in cloud storage and served via CDN.
        </p>
        <div className="space-y-1 divide-y" style={{ borderColor: 'var(--cr-border)' }}>
          <HeroImageUpload
            label="Light Mode Hero Image"
            mode="light"
            value={config.branding.heroImageLight}
            onChange={(v) => updateBranding('heroImageLight', v)}
          />
          <HeroImageUpload
            label="Dark Mode Hero Image"
            mode="dark"
            value={config.branding.heroImageDark}
            onChange={(v) => updateBranding('heroImageDark', v)}
          />
        </div>
        <div className="mt-3" style={{ borderTop: '1px solid var(--cr-border)', paddingTop: '12px' }}>
          <TextRow
            label="Hero Image Position"
            value={config.branding.heroPosition}
            onChange={(v) => updateBranding('heroPosition', v)}
            placeholder="center top"
          />
        </div>
      </EditorSection>

      {/* Bottom actions */}
      <div className="flex items-center justify-end gap-3 pb-4 pt-2">
        <Button variant="outline" onClick={handleReset} className="gap-1.5">
          <RotateCcw className="h-4 w-4" />
          Reset to Defaults
        </Button>
        <Button
          onClick={handleSave}
          className="gap-1.5"
          style={{
            backgroundColor: 'var(--cr-primary)',
            color: 'var(--cr-primary-foreground)',
          }}
        >
          <Save className="h-4 w-4" />
          Save Changes
        </Button>
      </div>
    </div>
  );
}
