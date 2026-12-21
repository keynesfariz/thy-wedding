import { z } from 'zod';

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

const requiredTrimmed = (max: number) => z.string().trim().min(1).max(max);

export const submitWeddingOrderSchema = z.object({
  orderKind: z.enum(['initial_publish', 'delta_upgrade']),
  weddingId: z.uuid(),
  transferReference: optionalTrimmed(120),
  coupleNote: optionalTrimmed(500),
});

export const submitCreditTopupSchema = z.object({
  creditPackCode: requiredTrimmed(64),
  transferReference: optionalTrimmed(120),
  coupleNote: optionalTrimmed(500),
});

export const markBillingOrderPaidSchema = z.object({
  orderId: z.uuid(),
  paymentMethod: requiredTrimmed(64),
  referenceCode: optionalTrimmed(120),
  adminNotes: optionalTrimmed(500),
});

export const cancelOrRejectBillingOrderSchema = z.object({
  orderId: z.uuid(),
  reason: optionalTrimmed(500),
});

export const pricingCatalogUpdateSchema = z.object({
  code: requiredTrimmed(64),
  label: requiredTrimmed(120),
  description: optionalTrimmed(500),
  priceIdr: z.number().int().min(0),
  creditsGranted: z.number().int().min(0),
  isActive: z.boolean(),
});

export const adminPaymentAdjustmentSchema = z
  .object({
    entryType: z.enum(['refund', 'adjustment', 'revert']),
    amountIdr: z.number().int(),
    paymentMethod: requiredTrimmed(64),
    adminNotes: requiredTrimmed(500),
    weddingId: z.uuid().optional(),
    billingOrderId: z.uuid().optional(),
    referenceCode: optionalTrimmed(120),
    markOrderRefunded: z.boolean().default(false),
    revertWeddingUnpaid: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (
      (data.entryType === 'refund' || data.entryType === 'revert') &&
      data.amountIdr > 0
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['amountIdr'],
        message: 'Refund and revert amounts must be non-positive (<= 0).',
      });
    }
    if (data.markOrderRefunded && !data.billingOrderId) {
      ctx.addIssue({
        code: 'custom',
        path: ['billingOrderId'],
        message: 'billingOrderId is required when marking an order refunded.',
      });
    }
    if (data.revertWeddingUnpaid && !data.weddingId && !data.billingOrderId) {
      ctx.addIssue({
        code: 'custom',
        path: ['weddingId'],
        message: 'weddingId or billingOrderId is required to revert a wedding.',
      });
    }
  });

export const adminAdjustCreditsSchema = z
  .object({
    bucket: z.enum(['user_wallet', 'wedding_starter']),
    delta: z
      .number()
      .int()
      .refine((v) => v !== 0, {
        message: 'Credit adjustment delta must be non-zero.',
      }),
    reason: z.enum(['admin_grant', 'admin_adjustment']),
    note: requiredTrimmed(500),
    userId: z.uuid().optional(),
    weddingId: z.uuid().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.bucket === 'user_wallet' && !data.userId) {
      ctx.addIssue({
        code: 'custom',
        path: ['userId'],
        message: 'userId is required for user_wallet credit adjustments.',
      });
    }
    if (data.bucket === 'wedding_starter' && !data.weddingId) {
      ctx.addIssue({
        code: 'custom',
        path: ['weddingId'],
        message:
          'weddingId is required for wedding_starter credit adjustments.',
      });
    }
  });
