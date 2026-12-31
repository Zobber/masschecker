import React from "react";

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 28,
  className = "",
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="32" height="32" rx="7" fill="var(--mc-ink)" />
      <rect x="8" y="9" width="4" height="18" rx="1" fill="var(--mc-bg)" />
      <rect x="24" y="9" width="4" height="18" rx="1" fill="var(--mc-bg)" />
      <path
        d="M12 9L18 17.5L24 9"
        stroke="var(--mc-bg)"
        strokeWidth="3.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <rect x="16" y="22" width="4" height="5" rx="1" fill="var(--mc-accent)" />
    </svg>
  );
};
