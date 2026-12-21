export function withoutContacts(prompt: string) {
  return prompt
    .normalize('NFKC')
    .replace(
      /(?:https?:\/\/|www\.)\S+|\S+@\S+|\b(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?/gi,
      '',
    )
    .replace(/[@#][\p{L}\p{M}\p{N}_-]+/gu, (tag) =>
      /^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(tag) ? tag : '',
    )
    .replace(/\+?\p{Nd}(?:[\s().-]*\p{Nd}){6,}/gu, '');
}

type Client = Awaited<
  ReturnType<typeof import('@/lib/supabase/server').createSupabaseServerClient>
>;
const words = /[\p{L}\p{M}\p{N}]+/gu;

export async function redactPrompt(
  raw: string,
  weddingId: string | null,
  client: Client,
) {
  const prompt = withoutContacts(raw);
  if (!prompt || !weddingId) return prompt;
  const blocked = new Set<string>();
  function protect(value: unknown) {
    if (typeof value !== 'string') return;
    for (const part of value.normalize('NFKC').toLowerCase().match(words) ?? [])
      blocked.add(part);
  }
  const { data } = await client
    .from('weddings')
    .select('partners')
    .eq('id', weddingId)
    .single()
    .throwOnError();
  if (Array.isArray(data.partners))
    for (const person of data.partners) {
      if (!person || typeof person !== 'object' || Array.isArray(person))
        continue;
      protect(person.name);
      protect(person.nickname);
      protect(person.full_name);
    }
  await protectGuests(client, weddingId, protect);
  return prompt.replace(words, (word) =>
    blocked.has(word.toLowerCase()) ? '' : word,
  );
}

async function protectGuests(
  client: Client,
  weddingId: string,
  protect: (text: unknown) => void,
) {
  const size = 1000;
  for (let at = 0; ; at += size) {
    const { data } = await client
      .from('guests')
      .select('display_name,rsvp_token,phone')
      .eq('wedding_id', weddingId)
      .order('id')
      .range(at, at + size - 1)
      .throwOnError();
    for (const guest of data) {
      protect(guest.display_name);
      protect(guest.rsvp_token);
      protect(guest.phone);
    }
    if (data.length < size) return;
  }
}
