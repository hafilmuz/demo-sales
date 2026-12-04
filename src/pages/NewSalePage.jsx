import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import InvoiceModal from '../components/InvoiceModal'
import {
  FACTOR,
  formatMoney,
  formatQty,
  fromBase,
  toBase,
  unitsFor,
} from '../lib/units'

export default function NewSalePage() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)

  // Search & filter
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  // Cart & Checkout states
  const [cart, setCart] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [saving, setSaving] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [lastSale, setLastSale] = useState(null)
const [showInvoice, setShowInvoice] = useState(false)

  async function fetchProducts() {
    setLoading(true)
    const [prodRes, catRes] = await Promise.all([
      supabase.from('products').select('*').order('name', { ascending: true }),
      supabase.from('categories').select('*').order('name', { ascending: true }),
    ])

    if (prodRes.error) {
      alert('Failed to load products: ' + prodRes.error.message)
    } else {
      setProducts(prodRes.data || [])
    }

    if (!catRes.error) {
      setCategories(catRes.data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchProducts()
  }, [])

  // Add 1 unit of a product to cart
  function addToCart(product) {
    setSuccessMsg('')
    if (product.stock_base <= 0) return

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id)
      if (existing) {
        const nextQty = Number(existing.qty || 0) + 1
        const nextBase = toBase(nextQty, existing.unit)
        if (nextBase > product.stock_base + 1e-8) {
          alert(`Not enough stock for ${product.name}.`)
          return prev
        }
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, qty: String(nextQty) }
            : item
        )
      }

      // Default unit is the product's price_unit (e.g. g or kg)
      const defaultUnit = product.price_unit
      if (toBase(1, defaultUnit) > product.stock_base + 1e-8) {
        // If less than 1 price_unit is left, fallback to stock_unit or smaller
        const fallbackQty = fromBase(product.stock_base, defaultUnit)
        return [
          ...prev,
          {
            productId: product.id,
            qty: String(Number(fallbackQty.toFixed(3))),
            unit: defaultUnit,
          },
        ]
      }

      return [
        ...prev,
        { productId: product.id, qty: '1', unit: defaultUnit },
      ]
    })
  }

  function updateCartItem(productId, newQty, newUnit) {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, qty: newQty, unit: newUnit }
          : item
      )
    )
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((item) => item.productId !== productId))
  }

  // Enrich cart items with product details, line totals, and stock checks
  const cartDetails = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId)
      if (!product) return null

      const numericQty = Number(item.qty)
      const baseQty = toBase(numericQty, item.unit)
      const lineTotal =
        numericQty > 0
          ? product.price * (baseQty / FACTOR[product.price_unit])
          : 0

      const invalidQty = !(numericQty > 0)
      const exceedsStock = baseQty > product.stock_base + 1e-8

      return {
        ...item,
        product,
        numericQty,
        baseQty,
        lineTotal,
        invalidQty,
        exceedsStock,
      }
    })
    .filter(Boolean)

  const grandTotal = cartDetails.reduce((sum, item) => sum + item.lineTotal, 0)
  const hasErrors =
    cartDetails.length === 0 ||
    cartDetails.some((item) => item.invalidQty || item.exceedsStock)

  // Complete Sale & save to Supabase
  async function handleCompleteSale() {
    if (hasErrors || saving) return
    setSaving(true)
    setSuccessMsg('')

    const receiptNo = 'S-' + Date.now().toString().slice(-6)
    const roundedTotal = Number(grandTotal.toFixed(2))

    // 1. Insert into sales table
    const { data: saleRow, error: saleError } = await supabase
      .from('sales')
      .insert([
        {
          receipt_no: receiptNo,
          payment_method: paymentMethod,
          total: roundedTotal,
        },
      ])
      .select()
      .single()

    if (saleError) {
      setSaving(false)
      alert('Error creating sale: ' + saleError.message)
      return
    }

    // 2. Insert all items into sale_items table
    const itemsPayload = cartDetails.map((item) => ({
      sale_id: saleRow.id,
      product_id: item.product.id,
      product_name: item.product.name,
      qty: item.numericQty,
      unit: item.unit,
      base_qty: item.baseQty,
      unit_price: item.product.price,
      price_unit: item.product.price_unit,
      line_total: Number(item.lineTotal.toFixed(2)),
    }))

    const { error: itemsError } = await supabase
      .from('sale_items')
      .insert(itemsPayload)

    if (itemsError) {
      setSaving(false)
      alert('Error saving sale items: ' + itemsError.message)
      return
    }

    // 3. Deduct stock for each sold product
    for (const item of cartDetails) {
      const newStockBase = Math.max(
        0,
        Number((item.product.stock_base - item.baseQty).toFixed(6))
      )
      await supabase
        .from('products')
        .update({ stock_base: newStockBase })
        .eq('id', item.product.id)
    }

    setSaving(false)
    setCart([])
    setLastSale({ ...saleRow, sale_items: itemsPayload })
    setSuccessMsg(
      `Sale ${receiptNo} completed! Total: ${formatMoney(roundedTotal)} (${paymentMethod})`
    )
    fetchProducts() // Reload latest stock from Supabase
  }

  const filteredProducts = products.filter((p) => {
    const matchesText = p.name.toLowerCase().includes(search.toLowerCase())
    const matchesCat = !categoryFilter || p.category === categoryFilter
    return matchesText && matchesCat
  })

  return (
    <div>
      {/* Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-widest text-amber-600">
            QUICK BILLING
          </p>
          <h2 className="font-serif text-2xl font-bold text-stone-900">
            New Sale
          </h2>
        </div>
        {cart.length > 0 && (
          <button
            onClick={() => setCart([])}
            className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            Clear Bill
          </button>
        )}
      </div>

      {/* Success Banner */}
     {successMsg && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <span>✓ {successMsg}</span>
          <div className="flex items-center gap-3">
            {lastSale && (
              <button
                onClick={() => setShowInvoice(true)}
                className="rounded-lg bg-emerald-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Print / Share A4 Invoice
              </button>
            )}
            <button
              onClick={() => setSuccessMsg('')}
              className="text-xs text-emerald-700 underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Two-Column POS Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: Product Picker */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name..."
              autoFocus
              className="w-full rounded-xl border border-stone-300 px-4 py-2.5 text-base sm:flex-1"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm sm:w-auto"
            >
             <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-10 text-center text-stone-500">
              Loading products...
            </p>
          ) : filteredProducts.length === 0 ? (
            <p className="py-10 text-center text-stone-500">
              No matching products found.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {filteredProducts.map((p) => {
                const available = fromBase(p.stock_base, p.stock_unit)
                const outOfStock = p.stock_base <= 0

                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="font-semibold text-stone-900">
                        {p.name}
                      </div>
                      <div className="text-xs text-stone-500">
                        {formatMoney(p.price)} / {p.price_unit} · Available:{' '}
                        <span
                          className={
                            outOfStock ? 'font-semibold text-red-600' : ''
                          }
                        >
                          {formatQty(available)} {p.stock_unit}
                        </span>
                      </div>
                    </div>

                    <button
                      disabled={outOfStock}
                      onClick={() => addToCart(p)}
                      className="rounded-xl bg-stone-100 px-3.5 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {outOfStock ? 'Out of stock' : '+ Add'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Current Bill / Checkout */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 lg:sticky lg:top-6 lg:col-span-5 lg:self-start">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold">Current Bill</h3>
            <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600">
              {cartDetails.length} item(s)
            </span>
          </div>

          {cartDetails.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 py-10 text-center text-sm text-stone-500">
              Click <b>+ Add</b> on any product to start a bill.
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {cartDetails.map((item) => (
                <div key={item.productId} className="py-3">
                 <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                    <div className="w-full sm:min-w-0 sm:flex-1">
                      <div className="truncate font-semibold text-stone-900">
                        {item.product.name}
                      </div>
                      <div className="text-xs text-stone-500">
                        {formatMoney(item.product.price)} /{' '}
                        {item.product.price_unit}
                      </div>
                    </div>

                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={item.qty}
                      onChange={(e) =>
                        updateCartItem(
                          item.productId,
                          e.target.value,
                          item.unit
                        )
                      }
                      className="min-w-0 flex-1 rounded-lg border border-stone-300 px-2.5 py-2 text-sm sm:w-20 sm:flex-none"
                    />

                    <select
                      value={item.unit}
                      onChange={(e) =>
                        updateCartItem(
                          item.productId,
                          item.qty,
                          e.target.value
                        )
                      }
                      className="min-w-0 flex-1 rounded-lg border border-stone-300 px-2.5 py-2 text-sm sm:w-20 sm:flex-none"
                    >
                      {unitsFor(item.product.stock_unit).map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() => removeFromCart(item.productId)}
                      className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-100"
                    >
                      ×
                    </button>
                  </div>

                  <div className="mt-1 flex items-center justify-between text-xs">
                    {item.exceedsStock ? (
                      <span className="font-semibold text-red-600">
                        Only{' '}
                        {formatQty(
                          fromBase(item.product.stock_base, item.unit)
                        )}{' '}
                        {item.unit} available
                      </span>
                    ) : item.invalidQty ? (
                      <span className="text-red-600">Enter a valid qty</span>
                    ) : (
                      <span className="text-stone-400">Stock OK</span>
                    )}
                    <span className="font-semibold text-stone-700">
                      {formatMoney(item.lineTotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Total & Payment */}
          <div className="mt-4 border-t border-stone-200 pt-4">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-base font-bold text-stone-700">
                Total Amount
              </span>
              <span className="text-2xl font-extrabold text-emerald-900">
                {formatMoney(grandTotal)}
              </span>
            </div>

            <div className="mb-4">
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
              </select>
            </div>

            <button
              disabled={hasErrors || saving}
              onClick={handleCompleteSale}
              className="w-full rounded-xl bg-emerald-900 py-3.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {saving ? 'Saving Sale...' : 'Complete Sale'}
            </button>
          </div>
        </div>
      </div>
      {showInvoice && lastSale && (
        <InvoiceModal sale={lastSale} onClose={() => setShowInvoice(false)} />
      )}
    </div>
  )
}