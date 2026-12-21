export type WishLocale = 'en' | 'id';

export type WishErrorCode =
  | 'not_found'
  | 'invalid_request'
  | 'dwell_too_fast'
  | 'token_required'
  | 'invalid_author_name'
  | 'invalid_message'
  | 'links_not_allowed'
  | 'duplicate_wish'
  | 'invalid_cursor'
  | 'server_error';

const ERROR_MESSAGES: Record<WishLocale, Record<WishErrorCode, string>> = {
  en: {
    not_found: 'Wedding wishes are not available for this invitation.',
    invalid_request: 'Please check your wish details and try again.',
    dwell_too_fast: 'Please wait a moment before sending your wish.',
    token_required:
      'Only guests with a personal invitation link can post wishes.',
    invalid_author_name: 'Please enter your name (1 to 80 characters).',
    invalid_message: 'Please write a wish (1 to 500 characters).',
    links_not_allowed:
      'Please remove website links or domain names from your wish and try again.',
    duplicate_wish: 'Your wish has already been posted. Thank you!',
    invalid_cursor: 'Invalid pagination cursor.',
    server_error: 'We could not save your wish right now. Please try again.',
  },
  id: {
    not_found: 'Ucapan pernikahan tidak tersedia untuk undangan ini.',
    invalid_request: 'Mohon periksa kembali ucapan Anda dan coba lagi.',
    dwell_too_fast: 'Mohon tunggu sebentar sebelum mengirim ucapan.',
    token_required:
      'Hanya tamu dengan tautan undangan pribadi yang dapat mengirim ucapan.',
    invalid_author_name: 'Mohon masukkan nama Anda (1 hingga 80 karakter).',
    invalid_message: 'Mohon tulis ucapan Anda (1 hingga 500 karakter).',
    links_not_allowed:
      'Mohon hapus tautan situs atau nama domain dari ucapan Anda lalu coba lagi.',
    duplicate_wish: 'Ucapan Anda sudah terkirim sebelumnya. Terima kasih!',
    invalid_cursor: 'Parameter halaman tidak valid.',
    server_error:
      'Ucapan Anda belum dapat disimpan saat ini. Silakan coba lagi.',
  },
};

const FEEDBACK_MESSAGES: Record<
  WishLocale,
  Record<'approved' | 'pending', string>
> = {
  en: {
    approved: 'Thank you! Your wish has been posted.',
    pending:
      'Thank you! Your wish has been received and will appear once approved by the couple.',
  },
  id: {
    approved: 'Terima kasih! Ucapan Anda telah ditampilkan.',
    pending:
      'Terima kasih! Ucapan Anda telah diterima dan akan tampil setelah disetujui kedua mempelai.',
  },
};

export function wishErrorMessage(
  code: WishErrorCode,
  locale: WishLocale,
): string {
  return ERROR_MESSAGES[locale][code];
}

export function wishFeedbackMessage(
  status: 'approved' | 'pending',
  locale: WishLocale,
): string {
  return FEEDBACK_MESSAGES[locale][status];
}
