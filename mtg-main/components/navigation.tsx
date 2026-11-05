'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { UserAvatar } from '@/components/user-avatar';
import { QuickSearch } from '@/components/quick-search';
import { NotificationBell } from '@/components/notification-bell';
import { ThemeSwitcher } from '@/components/theme-switcher';
import {
  Home,
  Boxes,
  Users,
  BookOpen,
  TrendingUp,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  Shield,
  Heart,
  Layers,
  BarChart2,
  ChevronDown,
  Trophy,
  Swords,
  Star,
  List,
  Compass,
  Lightbulb,
  Zap,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { DonateModal } from '@/components/donate-modal';

// ─────────────────────────────────────────────────────────────────────────────
// Nav structure
// ─────────────────────────────────────────────────────────────────────────────

interface NavDropdownItem {
  href: string;
  label: string;
  icon: React.ElementType;
  description?: string;
}

interface NavGroup {
  label: string;
  icon: React.ElementType;
  /** Prefix used to determine active state for the trigger */
  activePrefix?: string[];
  items: NavDropdownItem[];
}

/** Simple top-level links */
const primaryLinks = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/cubes', label: 'Cubes', icon: Boxes },
  { href: '/discover', label: 'Discover', icon: TrendingUp },
];

/** Dropdown groups */
const navGroups: NavGroup[] = [
  {
    label: 'Cards',
    icon: Layers,
    activePrefix: ['/cards', '/themes'],
    items: [
      {
        href: '/cards/popularity',
        label: 'Popularity',
        icon: TrendingUp,
        description: 'Most-cubed cards across all cubes',
      },
      {
        href: '/cards/stats',
        label: 'By Stats',
        icon: BarChart2,
        description: 'Sort by CMC, power & toughness',
      },
      {
        href: '/cards/sets',
        label: 'Sets',
        icon: Layers,
        description: 'Browse cards by set release',
      },
      {
        href: '/themes',
        label: 'Themes',
        icon: Compass,
        description: 'Archetype & theme hubs',
      },
    ],
  },
  {
    label: 'Play',
    icon: Swords,
    activePrefix: ['/leagues', '/tournaments', '/p1p1', '/drafts'],
    items: [
      {
        href: '/leagues',
        label: 'Leagues',
        icon: Trophy,
        description: 'Join or manage cube leagues',
      },
      {
        href: '/tournaments',
        label: 'Tournaments',
        icon: Swords,
        description: 'Competitive cube events',
      },
      {
        href: '/p1p1',
        label: 'Daily P1P1',
        icon: Star,
        description: 'Pick-one puzzles & challenges',
      },
      {
        href: '/drafts',
        label: 'Drafts',
        icon: Zap,
        description: 'Start or review a draft',
      },
    ],
  },
  {
    label: 'Community',
    icon: Users,
    activePrefix: ['/community', '/learn', '/inspiration', '/feed'],
    items: [
      {
        href: '/community',
        label: 'Community',
        icon: Users,
        description: 'Forums & discussion',
      },
      {
        href: '/learn',
        label: 'Learn',
        icon: BookOpen,
        description: 'Guides, articles & tutorials',
      },
      {
        href: '/inspiration',
        label: 'Inspiration',
        icon: Lightbulb,
        description: 'Cube ideas & featured builds',
      },
      {
        href: '/feed',
        label: 'Feed',
        icon: TrendingUp,
        description: 'Latest activity from the community',
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function NavGroupDropdown({
  group,
  pathname,
}: {
  group: NavGroup;
  pathname: string;
}) {
  const Icon = group.icon;
  const isActive = group.activePrefix?.some((p) => pathname.startsWith(p)) ?? false;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none',
          isActive ? 'text-primary' : 'text-muted-foreground'
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span>{group.label}</span>
        <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        {group.items.map((item) => {
          const ItemIcon = item.icon;
          const itemActive = pathname.startsWith(item.href);
          return (
            <DropdownMenuItem key={item.href} asChild>
              <Link
                href={item.href}
                className={cn(
                  'flex cursor-pointer items-start gap-2.5 py-2',
                  itemActive && 'text-primary'
                )}
              >
                <ItemIcon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div>
                  <p className="font-medium leading-none">{item.label}</p>
                  {item.description && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                  )}
                </div>
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Navigation
// ─────────────────────────────────────────────────────────────────────────────

export function Navigation() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);

  const isAdmin = (session?.user as any)?.role === 'ADMIN';

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  return (
    <TooltipProvider delayDuration={300}>
      <>
        <nav
          className="relative z-30 border-b backdrop-blur supports-[backdrop-filter]:bg-[var(--cr-nav-background)]/95"
          style={{
            backgroundColor: 'var(--cr-nav-background)',
            borderColor: 'var(--cr-nav-border)',
          }}
        >
          <div className="container flex h-16 items-center justify-between gap-2">
            {/* Logo */}
            <Link
              href="/"
              className="flex shrink-0 items-center space-x-2"
              style={{ color: 'var(--cr-nav-foreground)' }}
            >
              <Boxes className="h-6 w-6" style={{ color: 'var(--cr-nav-active)' }} />
              <span className="hidden text-xl font-bold sm:inline-block">CubeRec</span>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden flex-1 items-center gap-1 md:flex">
              {/* Quick search */}
              <QuickSearch />

              {/* Primary links */}
              <div className="flex items-center gap-0.5">
                {primaryLinks.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <Link
                          href={item.href}
                          className={cn(
                            'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors',
                          )}
                          style={{
                            color: isActive ? 'var(--cr-nav-active)' : 'var(--cr-nav-muted)',
                            backgroundColor: isActive ? 'var(--cr-nav-active-bg)' : undefined,
                          }}
                          onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.color = 'var(--cr-nav-foreground)'; }}
                          onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.color = 'var(--cr-nav-muted)'; }}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">{item.label}</TooltipContent>
                    </Tooltip>
                  );
                })}

                {/* Separator */}
                <div className="mx-1 h-4 w-px bg-border" />

                {/* Grouped dropdowns */}
                {navGroups.map((group) => (
                  <NavGroupDropdown key={group.label} group={group} pathname={pathname} />
                ))}

                {/* Separator */}
                <div className="mx-1 h-4 w-px bg-border" />

                {/* Audit — standalone utility link */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href="/audit"
                      className={cn(
                        'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground',
                        pathname.startsWith('/audit') ? 'text-primary' : 'text-muted-foreground'
                      )}
                    >
                      <BarChart2 className="h-4 w-4 shrink-0" />
                      <span>Audit</span>
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Audit a Cube</TooltipContent>
                </Tooltip>

                {/* Admin */}
                {isAdmin && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        href="/admin"
                        className={cn(
                          'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground',
                          pathname.startsWith('/admin') ? 'text-primary' : 'text-muted-foreground'
                        )}
                      >
                        <Shield className="h-4 w-4 shrink-0" />
                        <span className="hidden lg:inline">Admin</span>
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="lg:hidden">
                      Admin
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            </div>

            {/* Right controls */}
            <div className="flex shrink-0 items-center gap-2">
              <ThemeSwitcher variant="icon" className="hidden md:flex" />

              <button
                onClick={() => setDonateOpen(true)}
                className="hidden items-center gap-1.5 text-sm transition-colors md:flex"
                style={{ color: 'var(--cr-nav-muted)' }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--cr-favorite)')}
                onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--cr-nav-muted)')}
                aria-label="Support CubeRec"
              >
                <Heart className="h-4 w-4" />
                <span className="hidden lg:inline">Support</span>
              </button>

              {session ? (
                <>
                  <Button variant="default" size="sm" asChild className="hidden sm:flex">
                    <Link href="/cubes/create">
                      <span className="hidden lg:inline">Create Cube</span>
                      <span className="lg:hidden">New</span>
                    </Link>
                  </Button>

                  <NotificationBell />

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                        <UserAvatar
                          user={{
                            id: (session.user as any).id ?? '',
                            name: session.user?.name,
                            image: session.user?.image,
                            slug: (session.user as any).slug ?? null,
                          }}
                          size="md"
                          linkToProfile={false}
                        />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-56" align="end" forceMount>
                      <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col space-y-1">
                          <p className="text-sm font-medium leading-none">
                            {session.user?.name || 'User'}
                          </p>
                          <p className="text-xs leading-none text-muted-foreground">
                            {session.user?.email}
                          </p>
                        </div>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/profile" className="cursor-pointer">
                          <User className="mr-2 h-4 w-4" />
                          <span>Profile</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/my-cubes" className="cursor-pointer">
                          <Boxes className="mr-2 h-4 w-4" />
                          <span>My Cubes</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/achievements" className="flex cursor-pointer items-center gap-2">
                          <Star className="h-4 w-4" />
                          Achievements
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/wishlists" className="flex cursor-pointer items-center gap-2">
                          <List className="h-4 w-4" />
                          Wishlists
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/settings" className="cursor-pointer">
                          <Settings className="mr-2 h-4 w-4" />
                          <span>Settings</span>
                        </Link>
                      </DropdownMenuItem>
                      {(session.user as any).role === 'ADMIN' && (
                        <DropdownMenuItem asChild>
                          <Link href="/admin" className="cursor-pointer">
                            <Shield className="mr-2 h-4 w-4" />
                            <span>Admin</span>
                          </Link>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onClick={() => signOut({ callbackUrl: '/' })}
                      >
                        <LogOut className="mr-2 h-4 w-4" />
                        <span>Log out</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              ) : (
                <div className="hidden items-center gap-2 md:flex">
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/auth/signin">Sign In</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link href="/auth/signin">Get Started</Link>
                  </Button>
                </div>
              )}

              {/* Mobile Menu Button */}
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </Button>
            </div>
          </div>

          {/* Mobile Menu */}
          <div
            className={cn(
              'overflow-hidden border-t transition-all duration-200 ease-in-out md:hidden',
              mobileMenuOpen ? 'max-h-screen opacity-100' : 'max-h-0 opacity-0'
            )}
          >
            <div className="container space-y-4 py-4">
              {/* Primary links */}
              <div className="space-y-1">
                {primaryLinks.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}

                {/* Audit */}
                <Link
                  href="/audit"
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    pathname.startsWith('/audit')
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )}
                >
                  <BarChart2 className="h-5 w-5 shrink-0" />
                  <span>Audit a Cube</span>
                </Link>
              </div>

              {/* Grouped sections */}
              {navGroups.map((group) => {
                const GroupIcon = group.icon;
                return (
                  <div key={group.label} className="space-y-1">
                    <p className="flex items-center gap-1.5 px-3 pb-0.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <GroupIcon className="h-3.5 w-3.5" />
                      {group.label}
                    </p>
                    {group.items.map((item) => {
                      const ItemIcon = item.icon;
                      const isActive = pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={cn(
                            'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                          )}
                        >
                          <ItemIcon className="h-5 w-5 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}

              {/* Admin */}
              {isAdmin && (
                <div className="space-y-1">
                  <Link
                    href="/admin"
                    className={cn(
                      'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      pathname.startsWith('/admin')
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    )}
                  >
                    <Shield className="h-5 w-5 shrink-0" />
                    <span>Admin</span>
                  </Link>
                </div>
              )}

              {/* Support */}
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDonateOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-rose-500"
              >
                <Heart className="h-5 w-5 shrink-0" />
                <span>Support CubeRec</span>
              </button>

              {/* Auth actions */}
              {session ? (
                <div className="border-t pt-3">
                  <Button variant="default" size="sm" className="w-full" asChild>
                    <Link href="/cubes/create">Create Cube</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 border-t pt-3">
                  <Button variant="outline" size="sm" className="w-full" asChild>
                    <Link href="/auth/signin">Sign In</Link>
                  </Button>
                  <Button size="sm" className="w-full" asChild>
                    <Link href="/auth/signin">Get Started</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </nav>
        <DonateModal open={donateOpen} onOpenChange={setDonateOpen} />
      </>
    </TooltipProvider>
  );
}
