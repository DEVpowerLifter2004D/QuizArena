type GridIntensity = 'faint' | 'low' | 'medium' | 'high';

const OPACITY: Record<GridIntensity, string> = {
  faint: 'rgba(255,77,61,0.012)',
  low: 'rgba(255,77,61,0.018)',
  medium: 'rgba(255,77,61,0.028)',
  high: 'rgba(255,77,61,0.04)',
};

type Props = {
  intensity?: GridIntensity;
};

export default function GridLines({ intensity = 'high' }: Props) {
  const c = OPACITY[intensity];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage: `linear-gradient(to right, ${c} 1px, transparent 1px), linear-gradient(to bottom, ${c} 1px, transparent 1px)`,
        backgroundSize: '96px 96px',
        maskImage: 'linear-gradient(to bottom, #000 0%, #000 65%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 65%, transparent 100%)',
      }}
    />
  );
}
