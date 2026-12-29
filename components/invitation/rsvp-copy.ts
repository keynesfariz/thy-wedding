export type RsvpUiLocale = 'en' | 'id';

const en = {
  notice:
    'Please open your personal invitation link to see your celebrations. If you need a hand, just reach out to us.',
  deadline: 'Please reply by',
  deadlinePassed:
    'The RSVP deadline has passed. Your saved response is now read-only.',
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
  selectAttendanceHint:
    'Please choose attending or unable to join for every celebration.',
  mealSumError:
    'Please make sure your meal selections match the number of attending guests.',
  networkError:
    'Could not connect to save your RSVP. Please check your connection and try again.',
  mealsLabel: 'Meals',
  savedUnavailableMealsLabel: 'Previously selected (no longer available)',
  notesLabel: 'Dietary notes',
};

const id: typeof en = {
  notice:
    'Silakan buka tautan undangan pribadi Anda untuk melihat rangkaian acara. Jika perlu bantuan, silakan hubungi kami.',
  deadline: 'Mohon konfirmasi sebelum',
  deadlinePassed:
    'Batas waktu konfirmasi telah berakhir. Tanggapan Anda yang tersimpan kini bersifat hanya-baca.',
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
    'Mohon pilih status kehadiran untuk setiap acara yang tertera.',
  mealSumError: 'Pastikan total porsi menu sama dengan jumlah tamu yang hadir.',
  networkError:
    'Gagal terhubung untuk menyimpan RSVP. Periksa koneksi Anda lalu coba lagi.',
  mealsLabel: 'Pilihan menu',
  savedUnavailableMealsLabel: 'Pilihan tersimpan (tidak lagi tersedia)',
  notesLabel: 'Catatan diet',
};

export const rsvpCopy = { en, id };
