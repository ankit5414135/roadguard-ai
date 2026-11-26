export const inputClasses =
  "h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm placeholder:text-muted transition-colors focus:border-brand disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-red-500";

export default function Input({ className = "", ...props }) {
  return <input className={`${inputClasses} ${className}`} {...props} />;
}
