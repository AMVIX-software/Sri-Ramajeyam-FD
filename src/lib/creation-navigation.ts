import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/queries/query-keys";

export const ADMIN_GROUPS_LIST_ROUTE = "/admin/groups";
export const ADMIN_MEMBERS_LIST_ROUTE = "/admin/members";

export interface RouterLike {
  push: (href: string) => void;
}

/**
 * Completes Regular Chit group creation after API success:
 * shows confirmation toast, invalidates group list queries, and redirects to the group list.
 */
export async function completeGroupCreation({
  queryClient,
  router,
  onSuccessToast,
  message,
  invalidateFundChit = false,
}: {
  queryClient: Pick<QueryClient, "invalidateQueries">;
  router: RouterLike;
  onSuccessToast: (msg: string) => void;
  message: string;
  invalidateFundChit?: boolean;
}): Promise<void> {
  onSuccessToast(message);
  await queryClient.invalidateQueries({ queryKey: queryKeys.groups.all });
  if (invalidateFundChit) {
    await queryClient.invalidateQueries({ queryKey: ["fund-chit"] });
  }
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  router.push(ADMIN_GROUPS_LIST_ROUTE);
}

/**
 * Completes member creation after API success:
 * shows confirmation toast, invalidates member & user queries, and redirects to the member list.
 */
export async function completeMemberCreation({
  queryClient,
  router,
  onSuccessToast,
  message,
}: {
  queryClient: Pick<QueryClient, "invalidateQueries">;
  router: RouterLike;
  onSuccessToast: (msg: string) => void;
  message: string;
}): Promise<void> {
  onSuccessToast(message);
  await queryClient.invalidateQueries({ queryKey: queryKeys.members.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
  router.push(ADMIN_MEMBERS_LIST_ROUTE);
}
