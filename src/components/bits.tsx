import { initials } from "@/lib/format";

export function Avatar({ name, color, size = 44 }: { name: string; color: string; size?: number }) {
  return (
    <span className="avatar" data-member={color} style={{ width: size, height: size, fontSize: size < 36 ? 12 : 16 }} aria-hidden>
      {initials(name)}
    </span>
  );
}

export function Empty({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="empty" data-testid="empty">
      <svg className="empty-glyph" viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="28" fill="var(--accent-soft)" />
        <path d="M22 36c4 6 16 6 20 0" fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinecap="round" />
        <circle cx="24" cy="28" r="2" fill="var(--accent)" />
        <circle cx="40" cy="28" r="2" fill="var(--accent)" />
      </svg>
      <p>{title}</p>
      {action}
    </div>
  );
}
