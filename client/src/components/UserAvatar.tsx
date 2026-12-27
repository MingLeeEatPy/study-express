import React from 'react';

// Center-crop and compress any uploaded photo (e.g. WeChat avatar) to a crisp 160x160 JPEG (~12-22KB)
export function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('无法识别该图片格式，请换一张 JPG/PNG/WebP 图片'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('浏览器不支持图片裁剪'));

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        // Prefer compact JPEG for universal iPad Safari + desktop compatibility
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface Props {
  avatarUrl?: string;
  avatarEmoji?: string;
  avatarColor?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<Props['size']>, string> = {
  xs: 'w-5 h-5 text-[10px] rounded-full',
  sm: 'w-6 h-6 text-xs rounded-full',
  md: 'w-7 h-7 text-sm rounded-xl',
  lg: 'w-11 h-11 text-xl rounded-2xl',
  xl: 'w-14 h-14 text-2xl rounded-2xl'
};

export const UserAvatar: React.FC<Props> = ({
  avatarUrl,
  avatarEmoji = '🍅',
  avatarColor = '#E85D4A',
  name = '乘客',
  size = 'md',
  className = ''
}) => {
  const sz = SIZE_MAP[size];
  if (avatarUrl && avatarUrl.trim()) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${sz} object-cover shrink-0 shadow-xs bg-stone-100 ${className}`}
      />
    );
  }
  return (
    <span
      className={`${sz} shrink-0 flex items-center justify-center shadow-xs select-none ${className}`}
      style={{ backgroundColor: avatarColor }}
    >
      {avatarEmoji}
    </span>
  );
};
