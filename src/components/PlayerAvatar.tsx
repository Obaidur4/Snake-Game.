import { useState } from 'react';
import { User } from 'lucide-react';
import { AVATAR_SRC_MAP } from '../config/assets';
import type { AvatarId } from '../types/game';

interface PlayerAvatarProps {
  avatarId: AvatarId;
  photoUrl?: string;
  username: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-20 w-20',
};

export function PlayerAvatar({
  avatarId,
  photoUrl,
  username,
  size = 'md',
  className = '',
}: PlayerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const src =
    avatarId === 'google' && photoUrl
      ? photoUrl
      : AVATAR_SRC_MAP[avatarId] || AVATAR_SRC_MAP.viper;

  const sizeClass = SIZE_CLASSES[size];

  if (!src || imgFailed) {
    return (
      <div
        className={`${sizeClass} ${className} flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 via-sky-500/15 to-purple-500/20 border border-slate-300 dark:border-white/15 text-emerald-600 dark:text-emerald-300`}
        aria-label={`${username} avatar`}
      >
        <User className="h-1/2 w-1/2" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${username} avatar`}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${sizeClass} ${className} shrink-0 rounded-xl border border-slate-200 dark:border-white/15 object-cover bg-slate-900`}
    />
  );
}
