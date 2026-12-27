// The till (UC-05 and UC-06). Everything works from the keyboard and the scanner (NFR-04).

import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, errorText, type ApiError } from '@/api/client'
import { useProducts } from '@/api/queries'
import type { Receipt } from '@/api/types'
import { config } from '@/config'
import {
  addProduct,
  cartTotals,
  emptyCart,
  moveSelection,
  refreshStock,
  removeLine,
  selectLine,
  setQty,
  type ScannedProduct,
} from '@/domain/cart'
import { formatMoney } from '@/domain/money'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { PageError, PageLoading } from '@/ui/PageStates'
import { useToast } from '@/ui/toasts'
import { useShortcuts } from '@/ui/useShortcuts'
import { beepForError } from './beep'
import { useCart } from './CartContext'
import { CartTable } from './CartTable'
import { categoriesOf, findProducts, isBarcodeText, isSku } from './findProducts'
import { PaymentDialog } from './PaymentDialog'
import { ProductList } from './ProductList'
import { SaleCompleteDialog } from './SaleCompleteDialog'
import { useBarcodeScanner } from './useBarcodeScanner'

export function CheckoutPage() {
  const { cart, updateCart } = useCart()
  const products = useProducts()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [lastScanned, setLastScanned] = useState<ScannedProduct | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isPaying, setIsPaying] = useState(false)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const scanInput = useRef<HTMLInputElement>(null)
  // Scans are looked up strictly one after the other, so fast scanning never loses a product.
  const lastLookup = useRef(Promise.resolve())
  const queryClient = useQueryClient()
  const showToast = useToast()

  const totals = cartTotals(cart)
  const isEmpty = cart.lines.length === 0
  const isDialogOpen = isPaying || receipt !== null
  const productsOnSale = (products.data ?? []).filter((product) => product.status === 'ACTIVE')
  const foundProducts = findProducts(productsOnSale, search, category)

  // Whenever no dialog is open, the cursor waits in the scan field.
  useEffect(() => {
    if (!isDialogOpen) scanInput.current?.focus()
  }, [isDialogOpen])

  function returnToScanning() {
    setEditingId(null)
    scanInput.current?.focus()
  }

  async function lookUp(code: string) {
    try {
      const product = await api.findProduct(code)
      if (!product) {
        setProblem(unknownCodeText(code))
        beepForError()
        return
      }
      setProblem(null)
      setLastScanned(product)
      updateCart((current) => addProduct(current, product))
    } catch (error) {
      setProblem(`${code} was not added. ${errorText(error)}`)
      beepForError()
    }
  }

  function clearSearch() {
    if (scanInput.current) scanInput.current.value = ''
    setSearch('')
  }

  function addByCode(code: string) {
    clearSearch()
    returnToScanning()
    lastLookup.current = lastLookup.current.then(() => lookUp(code))
  }

  /** Adds the product if the text can only mean one. Otherwise the cashier has to choose. */
  function addByText(text: string) {
    const matches = findProducts(productsOnSale, text, '')
    if (isBarcodeText(text) || isSku(productsOnSale, text) || matches.length === 0) addByCode(text)
    else if (matches.length === 1) addByCode(matches[0]!.sku)
    else setProblem(`${matches.length} products match "${text}". Choose one from the list.`)
  }

  /** After a pause inside a scan, `code` is only its last part. The field still has all digits. */
  function completeScan(code: string): string {
    const fieldText = scanInput.current!.value.trim()
    const isKnownBarcode = productsOnSale.some((product) => product.barcode === fieldText)
    return isKnownBarcode && fieldText.endsWith(code) ? fieldText : code
  }

  useBarcodeScanner((code) => {
    if (isPaying) return // the payment dialog handles this itself
    setReceipt(null)
    addByText(completeScan(code))
  })

  function submitSearch(event: FormEvent) {
    event.preventDefault()
    const text = scanInput.current!.value.trim()
    if (text) addByText(text)
  }

  function searchWhileTyping(text: string) {
    // The digits of a scan arrive within milliseconds. Drawing the list for each would slow it down.
    if (isBarcodeText(text)) return
    setSearch(text)
    // A search looks through the whole store, not only the category chosen before.
    setCategory('')
    setProblem(null)
  }

  function openPayment() {
    if (isEmpty) setProblem('Add at least one product before taking a payment.')
    else setIsPaying(true)
  }

  function removeSelected() {
    if (cart.selectedId) updateCart((current) => removeLine(current, cart.selectedId!))
    returnToScanning()
  }

  function clearSale() {
    if (isEmpty) return
    const clearedCart = cart
    updateCart(() => emptyCart)
    setLastScanned(null)
    setProblem(null)
    showToast('Sale cleared.', () => updateCart(() => clearedCart))
    returnToScanning()
  }

  useShortcuts(
    isDialogOpen
      ? {}
      : {
          F2: () => setEditingId(cart.selectedId),
          F4: removeSelected,
          F8: clearSale,
          F12: openPayment,
          ArrowUp: () => updateCart((current) => moveSelection(current, -1)),
          ArrowDown: () => updateCart((current) => moveSelection(current, 1)),
        },
  )

  function finishSale(newReceipt: Receipt) {
    updateCart(() => emptyCart)
    setLastScanned(null)
    setProblem(null)
    setIsPaying(false)
    setReceipt(newReceipt)
    // Stock and sales figures on the other pages are now out of date.
    void queryClient.invalidateQueries()
  }

  function handleOutOfStock(error: ApiError) {
    const { productId, available } = error.details as { productId: string; available: number }
    updateCart((current) => selectLine(refreshStock(current, productId, available), productId))
    setIsPaying(false)
    setProblem(error.message)
    beepForError()
  }

  return (
    <>
      <h1 className="sr-only">Checkout</h1>
      <p role="status" className="sr-only">
        {lastScanned && `${lastScanned.name}, ${formatMoney(lastScanned.sellingPrice)}`}
      </p>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_26rem]">
        <div className="panel min-w-0">
          <div className="space-y-3 p-4">
            <form onSubmit={submitSearch}>
              <TextField
                ref={scanInput}
                label="Scan a barcode or search for a product"
                placeholder="Name, SKU or barcode"
                autoFocus
                className="text-xl"
                onChange={(event) => searchWhileTyping(event.target.value)}
              />
            </form>
            {problem && <Notice tone="error">{problem}</Notice>}
            {products.isPending && <PageLoading />}
            {products.isError && (
              <PageError error={products.error} onReload={() => products.refetch()} />
            )}
          </div>
          {products.data && (
            <ProductList
              products={foundProducts}
              categories={categoriesOf(productsOnSale)}
              chosenCategory={category}
              onChooseCategory={(chosen) => {
                setCategory(chosen)
                clearSearch()
                returnToScanning()
              }}
              onAdd={(product) => addByCode(product.sku)}
            />
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <section aria-label="Current sale" className="panel">
            {isEmpty ? (
              <div className="px-4 py-10 text-center">
                <p className="text-lg font-semibold">Ready for the next customer</p>
                <p className="text-ink-soft">Scan a product or choose it from the list.</p>
              </div>
            ) : (
              <div className="lg:max-h-[calc(100dvh-28rem)] lg:overflow-y-auto">
                <CartTable
                  cart={cart}
                  editingId={editingId}
                  onSelect={(productId) => {
                    updateCart((current) => selectLine(current, productId))
                    returnToScanning()
                  }}
                  onQtyChanged={(productId, qty) => {
                    updateCart((current) => setQty(selectLine(current, productId), productId, qty))
                    returnToScanning()
                  }}
                  onEditCancelled={returnToScanning}
                />
              </div>
            )}
          </section>
          <div className="panel p-5">
            <dl className="space-y-1">
              <TotalRow label="Items">{totals.units}</TotalRow>
              <TotalRow label="Subtotal">{formatMoney(totals.subtotal)}</TotalRow>
              <TotalRow label="Tax">{formatMoney(totals.tax)}</TotalRow>
              <div className="flex items-baseline justify-between border-t-2 border-ink pt-2">
                <dt className="text-lg font-semibold">Total {config.currency}</dt>
                <dd className="text-4xl font-semibold">{formatMoney(totals.total)}</dd>
              </div>
            </dl>
            <Button
              look="primary"
              shortcut="F12"
              className="mt-4 min-h-14 w-full text-lg"
              onClick={openPayment}
            >
              Take payment
            </Button>
          </div>
          {!isEmpty && (
            <div className="grid grid-cols-3 gap-2">
              <Button shortcut="F2" className="!px-2" onClick={() => setEditingId(cart.selectedId)}>
                Quantity
              </Button>
              <Button shortcut="F4" className="!px-2" onClick={removeSelected}>
                Remove
              </Button>
              <Button shortcut="F8" className="!px-2" onClick={clearSale}>
                Clear
              </Button>
            </div>
          )}
        </aside>
      </div>

      {isPaying && (
        <PaymentDialog
          cart={cart}
          onPaid={finishSale}
          onOutOfStock={handleOutOfStock}
          onClose={() => setIsPaying(false)}
        />
      )}
      {receipt && <SaleCompleteDialog receipt={receipt} onClose={() => setReceipt(null)} />}
    </>
  )
}

function unknownCodeText(code: string): string {
  return isBarcodeText(code)
    ? `Unrecognized barcode: ${code}. Nothing was added.`
    : `No product is called "${code}". Nothing was added.`
}

function TotalRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
