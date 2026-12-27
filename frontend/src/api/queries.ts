// Everything the screens read from the server. Each entry has a name, so that two screens asking
// for the same thing share one answer.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'

export const useProducts = () => useQuery({ queryKey: ['products'], queryFn: api.products })

export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: api.categories })

export const useMovements = (productId: string) =>
  useQuery({ queryKey: ['movements', productId], queryFn: () => api.movements(productId) })

export const useSuppliers = () => useQuery({ queryKey: ['suppliers'], queryFn: api.suppliers })

export const usePurchases = (isWanted = true) =>
  useQuery({ queryKey: ['purchases'], queryFn: api.purchases, enabled: isWanted })

export const usePurchase = (purchaseId: string) =>
  useQuery({ queryKey: ['purchases', purchaseId], queryFn: () => api.purchase(purchaseId) })

export const useLowStock = () => useQuery({ queryKey: ['low-stock'], queryFn: api.lowStock })

export const useDailyReport = (date: string, isWanted = true) =>
  useQuery({
    queryKey: ['daily-report', date],
    queryFn: () => api.dailyReport(date),
    enabled: isWanted,
  })

export const useUsers = () => useQuery({ queryKey: ['users'], queryFn: api.users })

/**
 * For everything that changes data. Afterwards all lists are fetched again: one change often shows
 * in several places, for example a delivery changes the order, the stock and the alerts.
 */
export function useSave<Input, Result>(save: (input: Input) => Promise<Result>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: save,
    onSettled: () => queryClient.invalidateQueries(),
  })
}
