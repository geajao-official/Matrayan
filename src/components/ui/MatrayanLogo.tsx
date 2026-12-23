import React from 'react';

interface MatrayanLogoProps {
  className?: string;
}

export const MatrayanLogo: React.FC<MatrayanLogoProps> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 128 128"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="6" y="6" width="116" height="116" rx="28" fill="#171717" />
    <rect x="18" y="24" width="92" height="68" rx="10" stroke="#fafafa" strokeWidth="5.5" />
    <path
      d="M36 74V46L64 68L92 46V74"
      stroke="#fafafa"
      strokeWidth="7.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <line
      x1="42"
      y1="104"
      x2="86"
      y2="104"
      stroke="#fafafa"
      strokeWidth="6"
      strokeLinecap="round"
    />
  </svg>
);
