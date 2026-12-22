interface LogoMarkProps {
  size?: number;
}

export function LogoMark({ size = 28 }: LogoMarkProps) {
  return (
    <svg
      className="logo-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="10" fill="#151815" />
      <path d="M8.5 22.5L12.5 9.5" stroke="#D9FF58" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M15 22.5L19 9.5" stroke="#D9FF58" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M21.5 22.5L25.5 9.5" stroke="#D9FF58" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="25.4" cy="22.1" r="2.1" fill="#FF6B3D" />
    </svg>
  );
}
