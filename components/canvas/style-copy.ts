const en = {
  section: 'External CSS',
  copy: 'Copy prompt',
  copied: 'Prompt copied',
  preparing: 'Preparing prompt…',
  unavailable:
    'Could not remove private details. Reopen External CSS to retry.',
  clipboard: 'Clipboard unavailable. Allow clipboard access to copy.',
  css: 'Advanced CSS',
  fallback: 'Preview and copied prompt use the last valid CSS.',
  checking: 'Checking styles…',
  instructions:
    'Edit CSS or paste CSS with :root tokens or JSON from the copied prompt. Valid styles preview automatically.',
  private: 'Private references',
  send: 'Send up to three images to Gemini for this design. Detach to keep a file for later.',
  reference: 'Reference',
  detach: 'Detach',
  select: 'Select',
  add: 'Add reference',
  used: 'used',
};
const id: typeof en = {
  section: 'CSS eksternal',
  copy: 'Salin prompt',
  copied: 'Prompt disalin',
  preparing: 'Menyiapkan prompt…',
  unavailable:
    'Gagal menghapus data pribadi. Buka kembali CSS eksternal untuk mencoba lagi.',
  clipboard: 'Izinkan akses papan klip untuk menyalin prompt.',
  css: 'CSS lanjutan',
  fallback: 'Pratinjau dan prompt yang disalin memakai CSS valid terakhir.',
  checking: 'Memeriksa gaya…',
  instructions:
    'Edit CSS atau tempel CSS dengan token :root atau JSON dari prompt yang disalin. Gaya valid otomatis ditampilkan.',
  private: 'Referensi pribadi',
  send: 'Kirim hingga tiga gambar ke Gemini untuk desain ini. Lepas pilihan agar berkas tetap tersedia.',
  reference: 'Referensi',
  detach: 'Lepas',
  select: 'Pilih',
  add: 'Tambah referensi',
  used: 'terpakai',
};
export function styleCopy(locale: string) {
  return locale === 'id' ? id : en;
}

const errors: Record<string, string> = {
  fonts: 'Pilih font yang sesuai dengan token judul, isi, dan tulisan tangan.',
  removed:
    'Periksa selektor dan deklarasi CSS. Hapus sumber eksternal, impor, dan aturan yang tidak didukung.',
  json: 'Tempel JSON yang valid tanpa Markdown atau gunakan CSS biasa.',
  fields: 'Sertakan hanya themeConfig, tokens, googleFonts, dan cssOverrides.',
  css_parse_error: 'Periksa sintaks CSS dan nilai token.',
  insufficient_rules: 'Sertakan setidaknya sepuluh aturan gaya yang valid.',
  missing_hero_rule: 'Tambahkan gaya untuk #tw-hero.',
  budget_exceeded:
    'Batasi CSS hingga 128 KiB, 600 aturan termasuk token, dan empat tingkat selektor.',
  z_index_clamped: 'Nilai z-index dibatasi hingga 40.',
  removed_declaration: 'Deklarasi yang tidak valid atau tidak aman dihapus.',
  removed_selector: 'Selektor yang tidak valid atau tidak aman dihapus.',
  'removed_at-rule': 'Aturan @ yang tidak valid atau tidak aman dihapus.',
};
export function diagnostic(
  item: { message: string; code: string; field?: string },
  locale: string,
) {
  if (locale !== 'id') return item.message;
  if (item.field)
    return 'Periksa ' + item.field + ' sesuai pilihan di prompt yang disalin.';
  return (
    errors[item.code] ?? 'Periksa kembali aturan CSS dan font yang didukung.'
  );
}
