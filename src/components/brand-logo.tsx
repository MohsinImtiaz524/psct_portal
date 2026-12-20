import * as React from "react";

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
  return (
      <span className={`inline-flex items-center gap-2 ${className}`}>
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
        <g transform="rotate(-9 24 24)">
              <path
                d="M8 10 C8 8.9 8.9 8 10 8 L13 8 C19.1 8 22 10.9 22 17 L22 20 C22 21.1 21.1 22 20 22 L17 22 C10.9 22 8 19.1 8 13 Z"
                fill="currentColor"
              />
              <path
                d="M35 8 L38 8 C39.1 8 40 8.9 40 10 L40 13 C40 19.1 37.1 22 31 22 L28 22 C26.9 22 26 21.1 26 20 L26 17 C26 10.9 28.9 8 35 8 Z"
                fill="currentColor"
              />
              <path
                d="M17 26 L20 26 C21.1 26 22 26.9 22 28 L22 31 C22 37.1 19.1 40 13 40 L10 40 C8.9 40 8 39.1 8 38 L8 35 C8 28.9 10.9 26 17 26 Z"
                fill="currentColor"
              />
              <path
                d="M26 28 C26 26.9 26.9 26 28 26 L31 26 C37.1 26 40 28.9 40 35 L40 38 C40 39.1 39.1 40 38 40 L35 40 C28.9 40 26 37.1 26 31 Z"
                fill="#9fbd58"
              />
            </g>
        </svg>
        {showText && (
            <span className="font-bold tracking-tight">
              NSCT<span className="font-normal">Prep</span>
            </span>
      )}
          </span>
        );
}
