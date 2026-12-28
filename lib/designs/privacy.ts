export function withoutContacts(prompt: string) {
  return prompt
    .normalize('NFKC')
    .replace(/(?:\/wedding\/\S+|\b(?:invite|to)\s*(?:=|%3D)\s*\S+)/gi, '')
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

// A color shared with a name needs a style cue in the same phrase.
function paletteWords(prompt: string) {
  const offsets = new Set<number>();
  const colors =
    /\b(?:rose|sage|gold|ivory)\b(?:[\s,&/-]*(?:(?:and|dan)\s+)?(?:rose|sage|gold|ivory)\b)*/gi;
  for (const match of prompt.matchAll(colors)) {
    const before = prompt.slice(0, match.index);
    const after = prompt.slice(match.index + match[0].length);
    if (
      /\b(?:for|invite|guest|named|name|untuk|nama|tamu|undang)[:\s]+$/i.test(
        before,
      )
    )
      continue;
    if (
      !/\b(?:palet|palette|colou?rs?|shades?|tones?|soft|dusty|muted|warm|warna|nuansa|aksen|metallic|pastel)(?:\s+(?:of|with|dari|dengan))?[:\s]+$/i.test(
        before,
      ) &&
      !/^[-\s]+(?:palet|palette|colou?rs?|accents?|background|borders?|lines?|petals?|paper|florals?|decor|theme|garden|flowers?|tones?|green|pink|foil|lembut|muda|tua)\b/i.test(
        after,
      )
    )
      continue;
    for (const word of match[0].matchAll(words))
      offsets.add(match.index + word.index);
  }
  return offsets;
}

export async function redactPrompt(
  raw: string,
  weddingId: string | null,
  client: Client,
) {
  let prompt = withoutContacts(raw);
  if (!prompt || !weddingId) return prompt;
  const blocked = new Set<string>();
  const secrets = new Set<string>();
  function protect(value: unknown, secret = false) {
    if (typeof value !== 'string') return;
    if (secret && value) prompt = prompt.replaceAll(value, '');
    for (const part of value.normalize('NFKC').toLowerCase().match(words) ?? [])
      (secret ? secrets : blocked).add(part);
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
  const styles = paletteWords(prompt);
  return prompt.replace(words, (word, at) => {
    const key = word.toLowerCase();
    if (secrets.has(key)) return '';
    return blocked.has(key) && !styles.has(at) ? '' : word;
  });
}

async function protectGuests(
  client: Client,
  weddingId: string,
  protect: (text: unknown, secret?: boolean) => void,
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
      protect(guest.rsvp_token, true);
      protect(guest.phone, true);
    }
    if (data.length < size) return;
  }
}
