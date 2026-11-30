import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchWipLots, fetchWipSummary, saveRemark } from '@/api/wip';

export const useWipSummary = (audit: boolean) =>
  useQuery({
    queryKey: ['wip-summary', audit],
    queryFn: () => fetchWipSummary(audit),
    retry: 1,
  });

export const useWipLots = (params: { level?: number; q?: string; audit: boolean }) =>
  useQuery({
    queryKey: ['wip-lots', params.level ?? 'all', params.q ?? '', params.audit],
    queryFn: () => fetchWipLots(params),
    retry: 1,
    placeholderData: keepPreviousData,
  });

export const useSaveRemark = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      stockId: number | null;
      wo: string;
      process: string;
      remark: string;
      user: string;
    }) => saveRemark(input.wo, input.process, input.remark, input.user),

    retry: false,

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wip-lots'] }),
        queryClient.invalidateQueries({ queryKey: ['wip-style'] }),
      ]);
    },
  });
};
