import { z } from "zod";

const count = z.string().regex(/^(0|[1-9]\d*)$/);

export const publicImpactSchema = z.object({
  generatedAt: z.iso.datetime({ offset: true }),
  completedCircularTransactions: count,
  reusedListings: count,
  restoredListings: count,
  reportedWeightItems: count,
  reportedWeightGrams: count.nullable(),
  completedDonations: count,
  benefitedSchools: count,
  reportedOrganicWasteGrams: count.nullable(),
  reportedOrganicWasteKg: count.nullable(),
  byCategory: z.array(z.object({ category: z.string(), completedCount: count })),
  byMonth: z.array(z.object({ monthUtc: z.string().regex(/^\d{4}-\d{2}$/), completedCount: count })),
});

export const personalImpactSchema = z.object({
  completedPurchases: count,
  completedSales: count,
  reusedTransactions: count,
  restoredTransactions: count,
  reportedWeightItems: count,
  reportedWeightGrams: count.nullable(),
});
