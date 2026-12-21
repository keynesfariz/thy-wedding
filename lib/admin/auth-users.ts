import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export async function loadAuthEmailMap(): Promise<Map<string, string>> {
  const adminClient = createSupabaseAdminClient();
  const { data } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  return new Map(
    (data?.users ?? []).flatMap((user) =>
      user.email ? [[user.id, user.email] as const] : [],
    ),
  );
}
