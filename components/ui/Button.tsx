import { LucideIcon } from "lucide-react";

type ButtonProps = {
  children: React.ReactNode;
  href?: string;
  variant?: "primary" | "outline" | "ghost";
  icon?: LucideIcon;
  iconPosition?: "left" | "right";
  className?: string;
};

const variants = {
  primary: "btn-primary",
  outline: "btn-outline",
  ghost: "text-ink-muted hover:text-accent",
};

export default function Button({
  children,
  href = "#",
  variant = "primary",
  icon: Icon,
  iconPosition = "right",
  className = "",
}: ButtonProps) {
  const isExternal = /^https?:\/\//.test(href);

  return (
    <a
      href={href}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      className={`btn inline-flex items-center gap-2 px-4 py-2.5 font-display text-sm font-medium ${variants[variant]} ${className}`}
    >
      {Icon && iconPosition === "left" && (
        <Icon className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{children}</span>
      {Icon && iconPosition === "right" && (
        <Icon className="h-4 w-4" aria-hidden="true" />
      )}
    </a>
  );
}
