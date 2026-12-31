export function Marca({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0b5c73" />
      <path d="M8 5h16v21l-2.67-2.4L18.67 26 16 23.6 13.33 26l-2.66-2.4L8 26Z" fill="#fff" />
      <path d="m11.6 13.6 3.2 3.2 5.8-6.4" fill="none" stroke="#f3a712" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
