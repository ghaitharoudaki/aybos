// The open sale is kept above the pages, so looking something up elsewhere does not lose it.

import { createContext, use, useEffect, useState } from 'react'
import { emptyCart } from '@/domain/cart'

const CartContext = createContext(null)

export function useCart() {
  const state = use(CartContext)
  if (!state) throw new Error('useCart needs a CartProvider above it')
  return state
}

export function CartProvider({ children }) {
  const [cart, updateCart] = useState(emptyCart)
  const hasOpenSale = cart.lines.length > 0

  // Closing or reloading the tab in the middle of a sale asks first.
  useEffect(() => {
    if (!hasOpenSale) return
    const askBeforeLeaving = (event) => event.preventDefault()
    window.addEventListener('beforeunload', askBeforeLeaving)
    return () => window.removeEventListener('beforeunload', askBeforeLeaving)
  }, [hasOpenSale])

  return <CartContext value={{ cart, updateCart }}>{children}</CartContext>
}
