import React from "react";

export function CricketMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Three stumps */}
      <rect x="9" y="8" width="2.6" height="21" rx="1.2" fill="currentColor" />
      <rect x="16.7" y="8" width="2.6" height="21" rx="1.2" fill="currentColor" />
      <rect x="24.4" y="8" width="2.6" height="21" rx="1.2" fill="currentColor" />
      {/* Bails */}
      <rect x="8.2" y="5.6" width="8.5" height="2.2" rx="1.1" fill="currentColor" />
      <rect x="19.3" y="5.6" width="8.5" height="2.2" rx="1.1" fill="currentColor" />
      {/* Leather cricket ball with seam */}
      <circle cx="26.5" cy="24.5" r="6" className="fill-[#9E2A2B] dark:fill-[#DC2626]" />
      <path
        d="M23.3 20.5C25.2 22.8 25.2 26.2 23.3 28.5"
        stroke="#FAF8F4"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeDasharray="1.8 1.8"
      />
    </svg>
  );
}
