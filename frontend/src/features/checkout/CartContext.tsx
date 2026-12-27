// The open sale is kept above the pages, so looking something up elsewhere does not lose it.

import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { emptyCart, type Cart } from '@/domain/cart'

interface CartState {
  cart: Cart
  updateCart: (change: (cart: Cart) => Cart) => void
}

const CartContext = createContext<CartState | null>(null)

export function useCart(): CartState {
  const state = use(CartContext)
  if (!state) throw new Error('useCart needs a CartProvider above it')
  return state
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, updateCart] = useState(emptyCart)
  const hasOpenSale = cart.lines.length > 0

  // Closing or reloading the tab in the middle of a sale asks first.
  useEffect(() => {
    if (!hasOpenSale) return
    const askBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', askBeforeLeaving)
    return () => window.removeEventListener('beforeunload', askBeforeLeaving)
  }, [hasOpenSale])

  return <CartContext value={{ cart, updateCart }}>{children}</CartContext>
}
