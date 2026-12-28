const en = {
  section: 'Advanced CSS & External AI',
  copy: 'Copy prompt',
  copied: 'Prompt copied',
  clipboard: 'Clipboard unavailable. Allow clipboard access to copy.',
  cancel: 'Cancel paste',
  paste: 'Paste styles',
  output: 'External AI output',
  css: 'Advanced CSS',
  apply: 'Apply to preview',
  checking: 'Checking styles…',
  instructions:
    'Paste JSON from the copied prompt or plain CSS to keep your settings. Apply to preview before saving for 0 AI Credits.',
  references: 'References',
  private: 'Private references',
  send: 'Send up to three images to Gemini for this design. Detach to keep a file for later.',
  reference: 'Reference',
  detach: 'Detach',
  select: 'Select',
  add: 'Add reference',
  used: 'used',
};
const id: typeof en = {
  section: 'CSS lanjutan & AI eksternal',
  copy: 'Salin prompt',
  copied: 'Prompt disalin',
  clipboard: 'Izinkan akses papan klip untuk menyalin prompt.',
  cancel: 'Batalkan',
  paste: 'Tempel gaya',
  output: 'Hasil AI eksternal',
  css: 'CSS lanjutan',
  apply: 'Terapkan ke pratinjau',
  checking: 'Memeriksa gaya…',
  instructions:
    'Tempel JSON dari prompt yang disalin atau CSS biasa untuk mempertahankan pengaturan. Terapkan ke pratinjau sebelum menyimpan dengan 0 Kredit AI.',
  references: 'Referensi',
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
