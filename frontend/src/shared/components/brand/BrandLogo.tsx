/* ── Brand Logo ── */

import { NAVICON } from '@/features/landing/data';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 34, className }: BrandLogoProps) {
  return (
    <img
      src={NAVICON}
      alt=""
      width={size}
      height={size}
      className={className}
      decoding="async"
    />
  );
}
