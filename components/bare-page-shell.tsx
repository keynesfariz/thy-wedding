interface BarePageShellProps {
  title: string;
  description: string;
}

export function BarePageShell({ title, description }: BarePageShellProps) {
  return (
    <main>
      <h1>{title}</h1>
      <p>{description}</p>
    </main>
  );
}
