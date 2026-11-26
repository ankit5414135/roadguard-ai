// A simple white (or dark-surface) box with a border. Used everywhere.
export default function Card({ children, className = "", as: Tag = "div", ...props }) {
  return (
    <Tag className={`rounded-xl border border-border bg-surface p-5 shadow-sm ${className}`} {...props}>
      {children}
    </Tag>
  );
}
