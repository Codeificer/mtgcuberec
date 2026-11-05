import Link from 'next/link';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { cn } from './utils';

const sizeClasses = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
  xl: 'h-20 w-20',
} as const;

export interface UserAvatarUser {
  name?: string | null;
  image?: string | null;
  slug?: string | null;
  id: string;
}

export interface UserAvatarProps {
  user: UserAvatarUser;
  size?: keyof typeof sizeClasses;
  linkToProfile?: boolean;
  /** Base path for profile links. Defaults to '/profile'. */
  profileBasePath?: string;
  className?: string;
}

export function UserAvatar({ user, size = 'md', linkToProfile = true, profileBasePath = '/profile', className }: UserAvatarProps) {
  const initials = user.name
    ? user.name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const avatar = (
    <Avatar className={cn(sizeClasses[size], className)}>
      <AvatarImage src={user.image ?? undefined} alt={user.name ?? 'User'} />
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  );

  if (!linkToProfile) return avatar;
  return <Link href={`${profileBasePath}/${user.slug ?? user.id}`}>{avatar}</Link>;
}
