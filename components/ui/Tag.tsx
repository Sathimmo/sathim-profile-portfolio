type TagProps = {
  children: React.ReactNode;
  variant?: "outline" | "muted";
};

export default function Tag({ children, variant = "outline" }: TagProps) {
  if (variant === "muted") {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-faint">
        <span className="h-1 w-1 bg-ink-faint" aria-hidden="true" />
        {children}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center border border-line px-2 py-1 font-mono text-xs text-accent-muted">
      {children}
    </span>
  );
}
