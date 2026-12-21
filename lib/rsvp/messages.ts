export type RsvpLocale = 'en' | 'id';

export type RsvpErrorCode =
  | 'invalid_invitation'
  | 'deadline_passed'
  | 'invalid_pax'
  | 'meal_sum_mismatch'
  | 'invalid_meal_option'
  | 'uninvited_occasion'
  | 'duplicate_occasion'
  | 'invalid_dietary_notes'
  | 'invalid_status'
  | 'invalid_responses'
  | 'server_error';

const MESSAGES: Record<RsvpLocale, Record<RsvpErrorCode, string>> = {
  en: {
    invalid_invitation:
      'We could not verify your personal invitation link. Please check your link or contact the couple.',
    deadline_passed:
      'The RSVP deadline has passed. Your saved response can no longer be edited.',
    invalid_pax:
      'Please choose a valid number of guests within your reserved seats.',
    meal_sum_mismatch: 'Please assign a meal choice for every attending guest.',
    invalid_meal_option:
      'One or more selected meal options are no longer available. Please refresh and try again.',
    uninvited_occasion:
      'One of the selected celebrations is not part of your personal invitation.',
    duplicate_occasion: 'Duplicate celebration entries are not allowed.',
    invalid_dietary_notes: 'Dietary notes must be 500 characters or fewer.',
    invalid_status: 'Please select whether you will attend or decline.',
    invalid_responses:
      'Please review your RSVP selections and try submitting again.',
    server_error:
      'Something went wrong while saving your RSVP. Please try again in a moment.',
  },
  id: {
    invalid_invitation:
      'Tautan undangan pribadi Anda tidak dapat diverifikasi. Silakan periksa kembali tautan Anda atau hubungi kedua mempelai.',
    deadline_passed:
      'Batas waktu konfirmasi kehadiran telah berakhir. Tanggapan Anda tidak dapat diubah lagi.',
    invalid_pax:
      'Silakan pilih jumlah tamu yang sesuai dengan kuota kursi Anda.',
    meal_sum_mismatch:
      'Total porsi menu harus sama dengan jumlah tamu yang hadir.',
    invalid_meal_option:
      'Salah satu pilihan menu sudah tidak tersedia. Silakan muat ulang halaman dan coba lagi.',
    uninvited_occasion:
      'Salah satu acara yang dipilih tidak termasuk dalam undangan pribadi Anda.',
    duplicate_occasion:
      'Terdapat acara duplikat pada konfirmasi kehadiran Anda.',
    invalid_dietary_notes: 'Catatan diet maksimal 500 karakter.',
    invalid_status: 'Silakan pilih status kehadiran Anda.',
    invalid_responses:
      'Mohon periksa kembali pilihan RSVP Anda lalu coba kirim ulang.',
    server_error:
      'Terjadi kendala saat menyimpan RSVP Anda. Silakan coba beberapa saat lagi.',
  },
};

const VALIDATION_ERROR_CODES = new Set<RsvpErrorCode>([
  'deadline_passed',
  'invalid_pax',
  'meal_sum_mismatch',
  'invalid_meal_option',
  'uninvited_occasion',
  'duplicate_occasion',
  'invalid_dietary_notes',
  'invalid_status',
  'invalid_responses',
]);

export function rsvpErrorMessage(
  code: RsvpErrorCode,
  locale: RsvpLocale,
): string {
  return MESSAGES[locale][code];
}

export function isValidationErrorCode(
  value: string,
): value is Exclude<RsvpErrorCode, 'invalid_invitation' | 'server_error'> {
  return VALIDATION_ERROR_CODES.has(value as RsvpErrorCode);
}
