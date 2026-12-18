import { signOut } from '@/lib/auth/actions';
import { requireUser } from '@/lib/auth/session';
export const instant = false;

export default async function OnboardingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireUser();
  return (
    <main className="flex min-h-svh flex-col items-center justify-center p-6">
      {children}
      <form action={signOut}>
        <button className="p-3 text-sm underline" type="submit">
          Sign out
        </button>
      </form>
    </main>
  );
}
