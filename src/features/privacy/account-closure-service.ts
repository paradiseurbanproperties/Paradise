import "server-only";

import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const closureAssetsSchema = z.array(z.object({
  bucket: z.enum(["avatars", "listing-images", "identity-documents"]),
  path: z.string().min(1).max(1000),
}));

export async function completeAccountClosure(requestId: string, userId: string, actorId: string) {
  try {
    const service = createSupabaseServiceClient();
    const { data: assetsData, error: assetsError } = await service.rpc("service_get_account_closure_assets", {
      p_request_id: requestId,
    });
    const assets = assetsError ? null : closureAssetsSchema.safeParse(assetsData);
    if (!assets?.success) return { success: false as const };

    const assetsByBucket = new Map<string, string[]>();
    for (const asset of assets.data) {
      const paths = assetsByBucket.get(asset.bucket) ?? [];
      paths.push(asset.path);
      assetsByBucket.set(asset.bucket, paths);
    }
    for (const [bucket, paths] of assetsByBucket) {
      const { error } = await service.storage.from(bucket).remove(paths);
      if (error) return { success: false as const };
    }

    const { data: targetData, error: targetError } = await service.auth.admin.getUserById(userId);
    if (targetError || !targetData.user) return { success: false as const };
    const isSoftDeleted = "deleted_at" in targetData.user && Boolean(targetData.user.deleted_at);
    if (!isSoftDeleted) {
      const { error } = await service.auth.admin.deleteUser(userId, true);
      if (error) return { success: false as const };
    }

    const { error: assetsMarkedError } = await service.rpc("service_mark_account_closure_assets_deleted", {
      p_request_id: requestId,
    });
    if (assetsMarkedError) return { success: false as const };
    const { error: completionError } = await service.rpc("service_complete_account_closure", {
      p_request_id: requestId,
      p_user_id: userId,
      p_actor_id: actorId,
    });
    if (completionError) return { success: false as const };
    return { success: true as const };
  } catch {
    return { success: false as const };
  }
}
