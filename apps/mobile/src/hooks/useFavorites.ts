import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addFavorite, listFavoriteIds, removeFavorite } from '@/api/favorites';
import { useAuth } from '@/providers/AuthProvider';

export function useFavorites() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['favorites', user?.id], queryFn: listFavoriteIds, enabled: Boolean(user) });

  const toggle = useMutation({
    mutationFn: async (branchId: string) => {
      if (!user) throw new Error('auth_required');
      const isFav = (query.data ?? []).includes(branchId);
      if (isFav) await removeFavorite(user.id, branchId);
      else await addFavorite(user.id, branchId);
      return !isFav;
    },
    onMutate: async (branchId) => {
      const key = ['favorites', user?.id];
      const prev = qc.getQueryData<string[]>(key) ?? [];
      qc.setQueryData(key, prev.includes(branchId) ? prev.filter((x) => x !== branchId) : [branchId, ...prev]);
      return { prev };
    },
    onError: (_e, _id, ctx) => qc.setQueryData(['favorites', user?.id], ctx?.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['favorites', user?.id] }),
  });

  return {
    ids: query.data ?? [],
    isFavorite: (id: string) => (query.data ?? []).includes(id),
    toggle: toggle.mutateAsync,
    query,
  };
}
