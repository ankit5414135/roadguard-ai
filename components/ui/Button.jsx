import Link from "next/link";
import { Loader2 } from "lucide-react";

const variants = {
  primary:
    "bg-brand text-white hover:bg-brand-strong dark:text-slate-900 dark:hover:bg-brand-strong",
  secondary:
    "border border-border bg-surface text-foreground hover:bg-surface-muted",
  ghost: "text-foreground hover:bg-surface-muted",
};

const sizes = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

// If you pass `href`, it renders a link. Otherwise a <button>.
export default function Button({
  children,
  href,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  plain = false, // a normal <a> (for file downloads and API links, which must not be opened by the router)
  className = "",
  ...props
}) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${sizes[size]} ${className}`;

  if (href && plain) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  if (href) {
    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} disabled={loading || disabled} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
