export type RsvpUiLocale = 'en' | 'id';

const en = {
  notice:
    'Open your personal invitation link to see your Events. Ask the couple if you need a link.',
  deadline: 'Please reply by',
  deadlinePassed:
    'The RSVP deadline has passed. Your saved response is read-only.',
  max: 'Seats reserved',
  pending: 'Awaiting your reply',
  attending: 'Attending',
  declined: 'Unable to join us',
  guestsLabel: 'Number of guests',
  decreaseGuests: (title: string) => `Decrease guests for ${title}`,
  increaseGuests: (title: string) => `Increase guests for ${title}`,
  mealHeading: 'Meal selection',
  mealSingleHint: 'Choose one meal option',
  mealRemaining: (count: number) =>
    count === 1 ? '1 meal remaining' : `${count} meals remaining`,
  mealComplete: 'All meals selected',
  addMeal: (label: string) => `Add ${label}`,
  removeMeal: (label: string) => `Remove ${label}`,
  dietaryLabel: 'Dietary notes or allergies (optional)',
  dietaryPlaceholder: 'e.g. Vegetarian, nut allergy, halal only',
  saveButton: 'Save RSVP',
  updateButton: 'Update RSVP',
  savingButton: 'Saving…',
  savedMessage:
    'Your RSVP has been saved. You can revisit this link anytime before the deadline to make changes.',
  selectAttendanceHint: 'Choose attending or unable to join for every Event.',
  mealSumError: 'Match your meal choices to the number of attending guests.',
  networkError:
    'Could not save your RSVP. Check your connection and try again.',
  mealsLabel: 'Meals',
  savedUnavailableMealsLabel: 'Previously selected (no longer available)',
  notesLabel: 'Dietary notes',
};

const id: typeof en = {
  notice:
    'Buka tautan undangan pribadi Anda untuk melihat acara. Hubungi kedua mempelai jika Anda memerlukan tautan.',
  deadline: 'Mohon konfirmasi sebelum',
  deadlinePassed:
    'Batas waktu RSVP telah berakhir. Tanggapan tersimpan bersifat hanya-baca.',
  max: 'Kursi tersedia',
  pending: 'Menunggu konfirmasi',
  attending: 'Hadir',
  declined: 'Tidak dapat hadir',
  guestsLabel: 'Jumlah tamu hadir',
  decreaseGuests: (title: string) => `Kurangi tamu untuk ${title}`,
  increaseGuests: (title: string) => `Tambah tamu untuk ${title}`,
  mealHeading: 'Pilihan menu',
  mealSingleHint: 'Pilih satu menu',
  mealRemaining: (count: number) => `Sisa ${count} pilihan menu`,
  mealComplete: 'Semua menu terpilih',
  addMeal: (label: string) => `Tambah ${label}`,
  removeMeal: (label: string) => `Kurangi ${label}`,
  dietaryLabel: 'Catatan diet atau alergi (opsional)',
  dietaryPlaceholder: 'Contoh: Vegetarian, alergi kacang, halal',
  saveButton: 'Simpan RSVP',
  updateButton: 'Perbarui RSVP',
  savingButton: 'Menyimpan…',
  savedMessage:
    'Konfirmasi kehadiran Anda telah tersimpan. Anda dapat membuka tautan ini kembali sebelum batas waktu untuk mengubahnya.',
  selectAttendanceHint:
    'Pilih hadir atau tidak dapat hadir untuk setiap acara.',
  mealSumError: 'Samakan jumlah pilihan menu dengan jumlah tamu yang hadir.',
  networkError: 'Gagal menyimpan RSVP. Periksa koneksi Anda lalu coba lagi.',
  mealsLabel: 'Pilihan menu',
  savedUnavailableMealsLabel: 'Pilihan tersimpan (tidak lagi tersedia)',
  notesLabel: 'Catatan diet',
};

export const rsvpCopy = { en, id };
