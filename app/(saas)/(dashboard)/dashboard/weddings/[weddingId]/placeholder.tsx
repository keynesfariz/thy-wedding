export function Placeholder({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <section>
      <h1 className="font-heading text-3xl">{title}</h1>
      <div className="mt-6 rounded-xl border p-6">
        <h2 className="font-semibold">Coming soon</h2>
        <p className="mt-2 text-muted-foreground">{description}</p>
        {children}
      </div>
    </section>
  );
}
