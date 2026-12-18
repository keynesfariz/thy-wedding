interface SaasPagePlaceholderProps {
  title: string;
  description: string;
}

export function SaasPagePlaceholder({
  title,
  description,
}: SaasPagePlaceholderProps) {
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-3 p-6">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-muted-foreground text-sm">{description}</p>
    </section>
  );
}
