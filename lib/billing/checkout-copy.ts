import { resolveBillingLocale, type BillingLocale } from './history-copy';

export type CheckoutCopy = {
  amountDueLabel: string;
  initialPurchaseHeading: string;
  upgradeHeading: string;
  unpaidItemsLabel: string;
  unpaidBadge: string;
  paidBadge: string;
  paidItemsTrigger: (count: number, formattedTotal: string) => string;
  billingSummary: string;
  totalPaid: string;
  paidItems: string;
  balanceDue: string;
  orderHistory: string;
  noBalanceTitle: string;
  noBalanceDescription: string;
  zeroPriceNote: string;
  pricingUnavailableTitle: string;
  pricingUnavailableAmount: string;
  pricingUnavailableDescription: (codes: string) => string;
  liveWeddingTitle: string;
  liveWeddingDescription: string;
  paymentInstructionsTitle: string;
  paymentMethodLegend: string;
  bankTransferLabel: string;
  qrisLabel: string;
  bankLabel: string;
  accountHolderLabel: string;
  accountNumberLabel: string;
  copyAccountNumber: string;
  copiedAccountNumber: string;
  copyFallback: string;
  qrisMerchantHeading: string;
  qrisNoImageNote: string;
  referenceLabel: string;
  referencePlaceholder: string;
  noteLabel: string;
  notePlaceholder: string;
  confirmPayment: string;
  submit: string;
  cancel: string;
  submittingPayment: string;
  verificationExplanation: string;
  whatsappHelp: string;
  whatsappOpensNewTab: string;
  ownerOnly: string;
  submitSuccess: (formattedAmount: string) => string;
  submitUnexpectedError: string;
  verificationSupport: string;
  awaitingTitle: string;
  awaitingDescription: string;
  submittedAmountLabel: string;
  statusLabel: string;
  pendingStatusBadge: string;
  viewOrderInHistory: string;
};

const CHECKOUT_COPY: Record<BillingLocale, CheckoutCopy> = {
  en: {
    verificationSupport: 'Verification & Support',
    billingSummary: 'Billing Summary',
    totalPaid: 'Total paid',
    paidItems: 'Paid items',
    balanceDue: 'Balance due',
    orderHistory: 'Order History',
    amountDueLabel: 'Amount due',
    initialPurchaseHeading: 'Initial purchase',
    upgradeHeading: 'Upgrade',
    unpaidItemsLabel: 'Unpaid items',
    unpaidBadge: 'Unpaid',
    paidBadge: 'Paid',
    paidItemsTrigger: (count, formattedTotal) =>
      `Paid items (${count}) · ${formattedTotal}`,
    noBalanceTitle: 'No balance due',
    noBalanceDescription:
      'All selected items are already paid. No transfer is required.',
    zeroPriceNote:
      'No transfer is required for Rp 0 items. Confirm payment to submit your order for verification.',
    pricingUnavailableTitle: 'Pricing unavailable',
    pricingUnavailableAmount: 'Unavailable',
    pricingUnavailableDescription: (codes) =>
      `Current pricing is unavailable for: ${codes}. Payment confirmation is disabled until pricing is restored.`,
    liveWeddingTitle: 'Your wedding stays live',
    liveWeddingDescription:
      'Your live invitation remains online while newly added unpaid additions stay hidden until verified.',
    paymentInstructionsTitle: 'Payment instructions',
    paymentMethodLegend: 'Payment method',
    bankTransferLabel: 'Bank transfer',
    qrisLabel: 'QRIS',
    bankLabel: 'Bank',
    accountHolderLabel: 'Account holder',
    accountNumberLabel: 'Account number',
    copyAccountNumber: 'Copy account number',
    copiedAccountNumber: 'Copied',
    copyFallback:
      'Could not access clipboard. Please copy the account number manually.',
    qrisMerchantHeading: 'Configured merchant instructions',
    qrisNoImageNote:
      'No scannable QR image is configured. Follow the merchant details above in your banking or e-wallet app.',
    referenceLabel: 'Reference (optional)',
    referencePlaceholder: 'e.g. BCA-20261221-8891',
    noteLabel: 'Note (optional)',
    notePlaceholder: 'Sender name or transfer time',
    confirmPayment: 'Confirm Payment',
    submit: 'Submit',
    cancel: 'Cancel',
    submittingPayment: 'Submitting…',
    verificationExplanation:
      'Confirming submits a payment claim for manual review. Only verification marks your order Paid.',
    whatsappHelp: 'WhatsApp help',
    whatsappOpensNewTab: 'Opens in a new tab',
    ownerOnly: 'Owner only',
    submitSuccess: (formattedAmount) =>
      `Payment claim submitted for verification (${formattedAmount}).`,
    submitUnexpectedError:
      'Could not submit payment confirmation. Your details were kept so you can try again.',
    awaitingTitle: 'Awaiting verification',
    awaitingDescription:
      'Your payment claim is under review. Duplicate orders are disabled while verification is pending, and only verification marks this order Paid.',
    submittedAmountLabel: 'Submitted amount',
    statusLabel: 'Status',
    pendingStatusBadge: 'Pending verification',
    viewOrderInHistory: 'View order in History',
  },
  id: {
    verificationSupport: 'Verifikasi & bantuan',
    billingSummary: 'Ringkasan tagihan',
    totalPaid: 'Total dibayar',
    paidItems: 'Item lunas',
    balanceDue: 'Sisa tagihan',
    orderHistory: 'Riwayat pesanan',
    amountDueLabel: 'Jumlah yang harus dibayar',
    initialPurchaseHeading: 'Pembelian awal',
    upgradeHeading: 'Upgrade',
    unpaidItemsLabel: 'Item belum dibayar',
    unpaidBadge: 'Belum dibayar',
    paidBadge: 'Lunas',
    paidItemsTrigger: (count, formattedTotal) =>
      `Item sudah dibayar (${count}) · ${formattedTotal}`,
    noBalanceTitle: 'Tidak ada tagihan',
    noBalanceDescription:
      'Semua item yang dipilih sudah lunas. Tidak diperlukan transfer.',
    zeroPriceNote:
      'Tidak diperlukan transfer untuk item Rp 0. Konfirmasi pembayaran untuk mengirim pesanan ke verifikasi.',
    pricingUnavailableTitle: 'Harga tidak tersedia',
    pricingUnavailableAmount: 'Tidak tersedia',
    pricingUnavailableDescription: (codes) =>
      `Harga saat ini tidak tersedia untuk: ${codes}. Konfirmasi pembayaran dinonaktifkan sampai harga tersedia kembali.`,
    liveWeddingTitle: 'Pernikahan tetap aktif',
    liveWeddingDescription:
      'Undangan Anda tetap aktif sementara tambahan yang belum dibayar tetap tersembunyi hingga diverifikasi.',
    paymentInstructionsTitle: 'Instruksi pembayaran',
    paymentMethodLegend: 'Metode pembayaran',
    bankTransferLabel: 'Transfer bank',
    qrisLabel: 'QRIS',
    bankLabel: 'Bank',
    accountHolderLabel: 'Atas nama',
    accountNumberLabel: 'Nomor rekening',
    copyAccountNumber: 'Salin nomor rekening',
    copiedAccountNumber: 'Tersalin',
    copyFallback:
      'Tidak dapat mengakses papan klip. Salin nomor rekening secara manual.',
    qrisMerchantHeading: 'Instruksi merchant terdaftar',
    qrisNoImageNote:
      'Gambar QR belum tersedia. Gunakan detail merchant di atas di aplikasi bank atau e-wallet Anda.',
    referenceLabel: 'Referensi (opsional)',
    referencePlaceholder: 'cth. BCA-20261221-8891',
    noteLabel: 'Catatan (opsional)',
    notePlaceholder: 'Nama pengirim atau waktu transfer',
    confirmPayment: 'Konfirmasi pembayaran',
    submit: 'Kirim',
    cancel: 'Batal',
    submittingPayment: 'Mengirim…',
    verificationExplanation:
      'Konfirmasi mengirim klaim pembayaran untuk ditinjau secara manual. Hanya verifikasi yang menandai pesanan Lunas.',
    whatsappHelp: 'Bantuan WhatsApp',
    whatsappOpensNewTab: 'Dibuka di tab baru',
    ownerOnly: 'Khusus pemilik',
    submitSuccess: (formattedAmount) =>
      `Klaim pembayaran dikirim untuk verifikasi (${formattedAmount}).`,
    submitUnexpectedError:
      'Gagal mengirim konfirmasi pembayaran. Isian Anda tetap tersimpan agar dapat dicoba kembali.',
    awaitingTitle: 'Menunggu verifikasi',
    awaitingDescription:
      'Klaim pembayaran Anda sedang ditinjau. Pesanan ganda dinonaktifkan selama menunggu verifikasi, dan hanya verifikasi yang menandai pesanan ini Lunas.',
    submittedAmountLabel: 'Jumlah dikirim',
    statusLabel: 'Status',
    pendingStatusBadge: 'Menunggu verifikasi',
    viewOrderInHistory: 'Lihat pesanan di Riwayat',
  },
};

export function getCheckoutCopy(locale?: string | null): CheckoutCopy {
  return CHECKOUT_COPY[resolveBillingLocale(locale)];
}
