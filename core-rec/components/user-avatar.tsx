import Link from 'next/link';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

const sizeClasses = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
  xl: 'h-20 w-20',
} as const;

interface UserAvatarProps {
  user: { name?: string | null; image?: string | null; slug?: string | null; id: string };
  size?: keyof typeof sizeClasses;
  linkToProfile?: boolean;
  className?: string;
}

export function UserAvatar({
  user,
  size = 'md',
  linkToProfile = true,
  className,
}: UserAvatarProps) {
  const initials = user.name
    ? user.name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '?';

  const avatar = (
    <Avatar className={cn(sizeClasses[size], className)}>
      <AvatarImage src={user.image ?? undefined} alt={user.name ?? 'User'} />
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  );

  if (!linkToProfile) return avatar;

  return <Link href={`/profile/${user.slug ?? user.id}`}>{avatar}</Link>;
}
