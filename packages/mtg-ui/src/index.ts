// ─── Utilities ───────────────────────────────────────────────────────────────
export {
  cn, formatDate, formatRelativeTime, truncate, formatNumber, formatCurrency,
  calculateWinRate, parseManaSymbols, getColorIdentity, getColorAbbr,
  debounce, generateId, sleep, isValidUrl, extractScryfallId, groupBy,
  sortBy, cubeUrl, markdownToPlainText,
} from "./utils";

// ─── Hooks ────────────────────────────────────────────────────────────────────
export { useToast, toast } from "./hooks/use-toast";

// ─── UI Primitives ────────────────────────────────────────────────────────────
export { Alert, AlertTitle, AlertDescription } from "./ui/alert";
export { Avatar, AvatarImage, AvatarFallback } from "./ui/avatar";
export { Badge, badgeVariants } from "./ui/badge";
export type { BadgeProps } from "./ui/badge";
export { Button, buttonVariants } from "./ui/button";
export type { ButtonProps } from "./ui/button";
export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent } from "./ui/card";
export { Checkbox } from "./ui/checkbox";
export {
  Dialog, DialogPortal, DialogOverlay, DialogClose, DialogTrigger, DialogContent,
  DialogHeader, DialogFooter, DialogTitle, DialogDescription,
} from "./ui/dialog";
export {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuCheckboxItem, DropdownMenuRadioItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuGroup, DropdownMenuPortal,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuRadioGroup,
} from "./ui/dropdown-menu";
export { Input } from "./ui/input";
export type { InputProps } from "./ui/input";
export { Label } from "./ui/label";
export { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";
export { Progress } from "./ui/progress";
export { RadioGroup, RadioGroupItem } from "./ui/radio-group";
export { ScrollArea, ScrollBar } from "./ui/scroll-area";
export {
  Select, SelectGroup, SelectValue, SelectTrigger, SelectContent,
  SelectLabel, SelectItem, SelectSeparator, SelectScrollUpButton, SelectScrollDownButton,
} from "./ui/select";
export { Separator } from "./ui/separator";
export { Skeleton } from "./ui/skeleton";
export { Slider } from "./ui/slider";
export { Switch } from "./ui/switch";
export { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
export { Textarea } from "./ui/textarea";
export type { TextareaProps } from "./ui/textarea";
export {
  ToastProvider, ToastViewport, Toast, ToastTitle, ToastDescription, ToastClose, ToastAction,
} from "./ui/toast";
export type { ToastProps, ToastActionElement } from "./ui/toast";
export { Toaster } from "./ui/toaster";
export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "./ui/tooltip";

// ─── MTG Display Components ───────────────────────────────────────────────────
export { MTGCard, CardTextView, CardViewToggle } from "./mtg-card";
export type { ViewMode } from "./mtg-card";

export {
  CardDisplayControls, SortSelect, sortCards,
  GRID_CLASSES, PACK_GRID_CLASSES, POOL_GRID_CLASSES, DECK_GRID_CLASSES, DRAFT_DECK_GRID_CLASSES,
  CARD_IMG_SIZES, CARD_PREVIEW_W, CARD_PREVIEW_H, CROP_OUTPUT_W, CROP_OUTPUT_H,
  CROP_FRAME_W, CROP_FRAME_H, TIMELINE_CARD_SIZES, SORT_OPTIONS,
} from "./card-display-controls";
export type { CardSize, SortBy, SortDir } from "./card-display-controls";

// ─── Interaction Helpers ──────────────────────────────────────────────────────
export { CardHoverPreview } from "./CardHoverPreview";
export type { CardHoverPreviewProps } from "./CardHoverPreview";

export { PostButton, PostForm } from "./PostForm";
export type { PostButtonProps, PostFormProps } from "./PostForm";

// ─── Hero / Dashboard ─────────────────────────────────────────────────────────
export { HeroStats } from "./hero-stats";
export type { HeroStat } from "./hero-stats";
export { CreateCubeCTA } from "./create-cube-cta";
export type { CreateCubeCTAProps } from "./create-cube-cta";
export { EmptyCubesCTA } from "./empty-cubes-cta";
export type { EmptyCubesCTAProps } from "./empty-cubes-cta";
export { DashboardHero } from "./dashboard-hero";
export type { DashboardHeroProps } from "./dashboard-hero";

// ─── Analytics ────────────────────────────────────────────────────────────────
export { AnalyticsDashboard, RangePicker, RANGE_OPTIONS } from "./analytics-dashboard";
export type { AnalyticsData } from "./analytics-dashboard";

// ─── Cube Analysis ────────────────────────────────────────────────────────────
export { ManaBaseAnalysis } from "./mana-base-analysis";
export type { ManaBaseCard } from "./mana-base-analysis";
export { CubeHealthDashboard } from "./cube-health-dashboard";
export type { CubeHealthCard } from "./cube-health-dashboard";

// ─── Card Filtering ───────────────────────────────────────────────────────────
export { CubeCardFilter, emptyFilters, applyFilters, countActiveFilters } from "./cube-card-filter";
export type { CubeCardFilters, CubeCardFilterOptions, CubeCardFilterProps } from "./cube-card-filter";

// ─── Theme ────────────────────────────────────────────────────────────────────
export { ThemeProvider } from "./theme-provider";
export { ThemeSwitcher } from "./theme-switcher";
export type { ThemeSwitcherProps } from "./theme-switcher";

// ─── User ─────────────────────────────────────────────────────────────────────
export { UserAvatar } from "./user-avatar";
export type { UserAvatarProps, UserAvatarUser } from "./user-avatar";

// ─── TCGPlayer ────────────────────────────────────────────────────────────────
export { TcgPlayerBuyButton, TcgPlayerCubeButton, tcgPlayerCardUrl, tcgPlayerMassEntryUrl, tcgPlayerMassEntryPayload } from "./tcgplayer";
export type { TcgPlayerBuyButtonProps, TcgPlayerCubeButtonProps } from "./tcgplayer";

// ─── Modals ───────────────────────────────────────────────────────────────────
export { DonateModal } from "./donate-modal";
export type { DonateModalProps } from "./donate-modal";
export { ReportCubeModal } from "./report-cube-modal";
export type { ReportCubeModalProps } from "./report-cube-modal";

// ─── Notifications ────────────────────────────────────────────────────────────
export { NotificationBell } from "./notification-bell";
export type { NotificationBellProps, NotificationPreview, NotificationItem } from "./notification-bell";

// ─── Ads ──────────────────────────────────────────────────────────────────────
export { AdUnit, AdSlot } from "./ad-unit";
export type { AdUnitData, AdUnitProps, AdSlotProps } from "./ad-unit";

// ─── Version Pickers ─────────────────────────────────────────────────────────
export { CardVersionPicker } from "./card-version-picker";
export type { CardVersionPickerProps, CardVersion } from "./card-version-picker";
export { ListCardVersionPicker } from "./list-card-version-picker";
export type { ListCardVersionPickerProps, ListCardVersion } from "./list-card-version-picker";

// ─── Search ───────────────────────────────────────────────────────────────────
export { QuickSearch } from "./quick-search";
export type { QuickSearchProps, QuickSearchResults, QuickSearchCubeResult, QuickSearchUserResult } from "./quick-search";

// ─── Similarity / Referrals ───────────────────────────────────────────────────
export { CubeSimilarityPanel } from "./cube-similarity-panel";
export type { CubeSimilarityPanelProps, CubeSimilarityData, SimilarCube } from "./cube-similarity-panel";
export { CubeReferralsPanel } from "./cube-referrals-panel";
export type { CubeReferralsPanelProps, CubeReferral } from "./cube-referrals-panel";

// ─── Import Progress ─────────────────────────────────────────────────────────
export { ImportProgressToast } from "./import-progress-toast";
export type { ImportProgressToastProps, ImportJob, ImportJobPhase } from "./import-progress-toast";

// ─── Image Cropper ────────────────────────────────────────────────────────────
export { CardImageCropper } from "./card-image-cropper";
export type { CardImageCropperProps } from "./card-image-cropper";

// ─── Markdown ─────────────────────────────────────────────────────────────────
export { MarkdownEditor, MarkdownPreview, MarkdownContent } from "./markdown-editor";
export type { MarkdownEditorProps, MarkdownPreviewProps } from "./markdown-editor";
