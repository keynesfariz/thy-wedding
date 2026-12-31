export type BillingLocale = 'en' | 'id';

export function resolveBillingLocale(
  locale: string | null | undefined,
): BillingLocale {
  return locale === 'id' ? 'id' : 'en';
}

export type BillingCopy = {
  pageTitle: string;
  ownerOnlyTitle: string;
  ownerOnlyDescription: string;
  ownerOnlyBadge: string;
  tabsAriaLabel: string;
  tabFeatures: string;
  tabCheckout: string;
  tabHistory: string;
  baseRequiredHint: string;
  paidFeaturesHeading: string;
  statusPaid: string;
  statusUnpaid: string;
  filterStatus: string;
  filterAll: string;
  filterPending: string;
  filterOther: string;
  searchLabel: string;
  noResults: string;
  copyLink: string;
  linkCopied: string;
  copyError: string;
  transferHeading: string;
  orderDescription: string;
  cancelPrompt: string;
  cancelExplanation: string;
  keepOrder: string;
  confirmCancel: string;
  historyHeading: string;
  historyEmptyTitle: string;
  historyEmptyDescription: string;
  accountCreditsNote: string;
  accountCreditsLink: string;
  netVerifiedLabel: string;
  pendingTotalLabel: string;
  orderNotFoundTitle: string;
  orderNotFoundDescription: string;
  orderKindInitial: string;
  orderKindDelta: string;
  orderStatus: Record<string, string>;
  entryType: Record<string, string>;
  paymentMethod: Record<string, string>;
  storedItemsLabel: string;
  orderTotalLabel: string;
  originalLabel: string;
  netRecordedLabel: string;
  orderIdLabel: string;
  directLinkLabel: string;
  transferReferenceLabel: string;
  coupleNoteLabel: string;
  submittedAtLabel: string;
  paidAtLabel: string;
  receiptsHeading: string;
  receiptOwnerOnlyNotice: string;
  noReceiptRecorded: string;
  noReceiptPending: string;
  methodLabel: string;
  referenceLabel: string;
  recordedAtLabel: string;
  notesLabel: string;
  standaloneNote: string;
  cancelPendingOrder: string;
  cancellingOrder: string;
  cancelSuccess: string;
};

const COPY: Record<BillingLocale, BillingCopy> = {
  en: {
    pageTitle: 'Billing & Features',
    ownerOnlyTitle: 'Owner only',
    ownerOnlyDescription:
      'Only the Wedding owner can change paid Features, submit payment confirmations, view receipts, or cancel pending orders.',
    ownerOnlyBadge: 'Owner only',
    tabsAriaLabel: 'Billing sections',
    tabFeatures: 'Features',
    tabCheckout: 'Checkout',
    tabHistory: 'History',
    baseRequiredHint: 'Required once per Wedding before publishing.',
    paidFeaturesHeading: 'Paid Features',
    statusPaid: 'Paid',
    statusUnpaid: 'Unpaid',
    filterStatus: 'Filter by status',
    filterAll: 'All',
    filterPending: 'Pending',
    filterOther: 'Other',
    searchLabel: 'Search orders or references',
    noResults: 'No matching transactions',
    copyLink: 'Copy link',
    linkCopied: 'Order link copied',
    copyError: 'Could not copy the link. Use the direct link instead.',
    transferHeading: 'Transfer details',
    orderDescription:
      'Order breakdown, transfer details and recorded receipts.',
    cancelPrompt: 'Cancel this pending order?',
    cancelExplanation:
      'This order will no longer be reviewed. You can submit a new order from Checkout.',
    keepOrder: 'Keep order',
    confirmCancel: 'Confirm cancellation',
    historyHeading: 'Transaction History',
    historyEmptyTitle: 'No transactions yet',
    historyEmptyDescription:
      'Orders and verified payment records for this Wedding will appear here.',
    accountCreditsNote: 'Personal AI Credit top-ups appear in your account.',
    accountCreditsLink: 'Account & AI Wallet',
    netVerifiedLabel: 'Net verified',
    pendingTotalLabel: 'Pending verification',
    orderNotFoundTitle: 'Order not found',
    orderNotFoundDescription:
      'That order could not be found in this Wedding’s Transaction History.',
    orderKindInitial: 'Initial publish',
    orderKindDelta: 'Upgrade',
    orderStatus: {
      paid: 'Paid',
      pending_verification: 'Pending verification',
      cancelled: 'Cancelled',
      refunded: 'Refunded',
      draft: 'Draft',
    },
    entryType: {
      payment: 'Payment',
      refund: 'Refund',
      adjustment: 'Adjustment',
      revert: 'Revert',
    },
    paymentMethod: {
      bank_transfer: 'Bank transfer',
      qris: 'QRIS',
      admin_credit_adjustment: 'Admin credit adjustment',
    },
    storedItemsLabel: 'Stored items',
    orderTotalLabel: 'Order total',
    originalLabel: 'Original',
    netRecordedLabel: 'Net recorded',
    orderIdLabel: 'Order ID',
    directLinkLabel: 'Direct link',
    transferReferenceLabel: 'Reference',
    coupleNoteLabel: 'Note',
    submittedAtLabel: 'Submitted',
    paidAtLabel: 'Verified',
    receiptsHeading: 'Receipts & verification',
    receiptOwnerOnlyNotice:
      'Owner only — payment receipts are visible only to the Wedding owner.',
    noReceiptRecorded: 'No payment receipt recorded.',
    noReceiptPending: 'No payment receipt recorded yet.',
    methodLabel: 'Method',
    referenceLabel: 'Reference',
    recordedAtLabel: 'Recorded',
    notesLabel: 'Notes',
    standaloneNote: 'Standalone record not linked to a billing order.',
    cancelPendingOrder: 'Cancel pending order',
    cancellingOrder: 'Cancelling…',
    cancelSuccess: 'Pending order cancelled.',
  },
  id: {
    pageTitle: 'Tagihan & Fitur',
    ownerOnlyTitle: 'Khusus pemilik',
    ownerOnlyDescription:
      'Hanya pemilik Pernikahan yang dapat mengubah Fitur berbayar, mengirim konfirmasi pembayaran, melihat bukti pembayaran, atau membatalkan pesanan tertunda.',
    ownerOnlyBadge: 'Khusus pemilik',
    tabsAriaLabel: 'Bagian tagihan',
    tabFeatures: 'Fitur',
    tabCheckout: 'Pembayaran',
    tabHistory: 'Riwayat',
    baseRequiredHint:
      'Diperlukan sekali per Pernikahan sebelum dipublikasikan.',
    paidFeaturesHeading: 'Fitur Berbayar',
    statusPaid: 'Lunas',
    statusUnpaid: 'Belum dibayar',
    filterStatus: 'Filter status',
    filterAll: 'Semua',
    filterPending: 'Tertunda',
    filterOther: 'Lainnya',
    searchLabel: 'Cari pesanan atau referensi',
    noResults: 'Tidak ada transaksi yang cocok',
    copyLink: 'Salin tautan',
    linkCopied: 'Tautan pesanan disalin',
    copyError: 'Gagal menyalin tautan. Gunakan tautan langsung.',
    transferHeading: 'Detail transfer',
    orderDescription: 'Rincian pesanan, detail transfer, dan bukti pembayaran.',
    cancelPrompt: 'Batalkan pesanan tertunda ini?',
    cancelExplanation:
      'Pesanan ini tidak akan diperiksa lagi. Anda dapat membuat pesanan baru dari Pembayaran.',
    keepOrder: 'Pertahankan pesanan',
    confirmCancel: 'Konfirmasi pembatalan',
    historyHeading: 'Riwayat Transaksi',
    historyEmptyTitle: 'Belum ada transaksi',
    historyEmptyDescription:
      'Pesanan dan catatan pembayaran terverifikasi untuk Pernikahan ini akan muncul di sini.',
    accountCreditsNote: 'Pembelian Kredit AI akun dicatat terpisah.',
    accountCreditsLink: 'Akun & Dompet AI',
    netVerifiedLabel: 'Total terverifikasi',
    pendingTotalLabel: 'Menunggu verifikasi',
    orderNotFoundTitle: 'Pesanan tidak ditemukan',
    orderNotFoundDescription:
      'Pesanan tersebut tidak ditemukan pada Riwayat Transaksi Pernikahan ini.',
    orderKindInitial: 'Publikasi awal',
    orderKindDelta: 'Upgrade',
    orderStatus: {
      paid: 'Lunas',
      pending_verification: 'Menunggu verifikasi',
      cancelled: 'Dibatalkan',
      refunded: 'Dikembalikan',
      draft: 'Draf',
    },
    entryType: {
      payment: 'Pembayaran',
      refund: 'Pengembalian dana',
      adjustment: 'Penyesuaian',
      revert: 'Pembatalan pembayaran',
    },
    paymentMethod: {
      bank_transfer: 'Transfer bank',
      qris: 'QRIS',
      admin_credit_adjustment: 'Penyesuaian kredit admin',
    },
    storedItemsLabel: 'Rincian tersimpan',
    orderTotalLabel: 'Total pesanan',
    originalLabel: 'Asli',
    netRecordedLabel: 'Tercatat bersih',
    orderIdLabel: 'ID Pesanan',
    directLinkLabel: 'Tautan langsung',
    transferReferenceLabel: 'Referensi',
    coupleNoteLabel: 'Catatan',
    submittedAtLabel: 'Dikirim',
    paidAtLabel: 'Diverifikasi',
    receiptsHeading: 'Bukti & verifikasi',
    receiptOwnerOnlyNotice:
      'Khusus pemilik — bukti pembayaran hanya terlihat oleh pemilik Pernikahan.',
    noReceiptRecorded: 'Belum ada bukti pembayaran tercatat.',
    noReceiptPending: 'Belum ada bukti pembayaran tercatat.',
    methodLabel: 'Metode',
    referenceLabel: 'Referensi',
    recordedAtLabel: 'Dicatat',
    notesLabel: 'Catatan',
    standaloneNote:
      'Catatan mandiri yang tidak terkait dengan pesanan tagihan.',
    cancelPendingOrder: 'Batalkan pesanan tertunda',
    cancellingOrder: 'Membatalkan…',
    cancelSuccess: 'Pesanan tertunda dibatalkan.',
  },
};

export function getBillingCopy(locale?: string | null): BillingCopy {
  return COPY[resolveBillingLocale(locale)];
}

export function formatPaymentMethodLabel(
  method: string,
  copy: BillingCopy,
): string {
  return copy.paymentMethod[method] ?? method.replaceAll('_', ' ');
}

export function formatOrderStatusLabel(
  status: string,
  locale?: string | null,
): string {
  const copy = getBillingCopy(locale);
  return copy.orderStatus[status] ?? status.replaceAll('_', ' ');
}

export function formatEntryTypeLabel(
  entryType: string,
  copy: BillingCopy,
): string {
  return copy.entryType[entryType] ?? entryType;
}
