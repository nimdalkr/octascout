export function SectionCard({
  title,
  children
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <article className="rounded-[22px] border border-[var(--border)] bg-white/70 p-5">
      <h3 className="text-lg font-semibold">{title}</h3>
      <div className="mt-3 text-sm leading-6 text-[var(--muted)]">{children}</div>
    </article>
  );
}
