interface BrandLogoProps {
  size?: number;
  showText?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 28,
  showText = true,
  className = "",
}: BrandLogoProps) {
  const width = showText ? Math.round(size * 3.78) : size;
  return <picture className={`inline-flex shrink-0 ${className}`}>
    <source media="(prefers-color-scheme: dark)" srcSet={showText ? "/brand/openmind-logo-dark-background.svg" : "/brand/openmind-favicon.svg"} />
    <img src={showText ? "/brand/openmind-logo.svg" : "/brand/openmind-symbol.svg"} alt="OpenMind" width={width} height={size} className="block h-auto max-w-full object-contain" />
  </picture>;
}
