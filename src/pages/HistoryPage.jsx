import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatMoney, formatQty } from '../lib/units'
import InvoiceModal from '../components/InvoiceModal'

export default function HistoryPage() {
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)

  const [dateFilter, setDateFilter] = useState('')
  const [search, setSearch] = useState('')

  // Store only the selected sale ID so modal stays in sync after updates
  const [activeSaleId, setActiveSaleId] = useState(null)
  const [invoiceSale, setInvoiceSale] = useState(null)
  const [processing, setProcessing] = useState(false)

  async function fetchSales() {
    setLoading(true)
    const { data, error } = await supabase
      .from('sales')
      .select('*, sale_items(*)')
      .order('created_at', { ascending: false })

    if (error) {
      alert('Failed to load sales history: ' + error.message)
    } else {
      setSales(data || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchSales()
  }, [])

  // Helper: add returned quantity back to product's current stock in Supabase
  async function restoreProductStock(productId, baseQtyToAdd) {
    if (!productId || !(baseQtyToAdd > 0)) return

    const { data: product, error: fetchErr } = await supabase
      .from('products')
      .select('stock_base')
      .eq('id', productId)
      .single()

    if (fetchErr || !product) return

    const updatedBase = Number(
      (Number(product.stock_base) + Number(baseQtyToAdd)).toFixed(6)
    )

    await supabase
      .from('products')
      .update({ stock_base: updatedBase })
      .eq('id', productId)
  }

  // 1. Return / Remove a single product from a sale
  async function handleReturnItem(sale, item) {
    if (
      !window.confirm(
        `Return "${item.product_name}" (${formatQty(item.qty)} ${item.unit}) and restore stock?`
      )
    ) {
      return
    }

    setProcessing(true)

    // Restore stock for this item
    await restoreProductStock(item.product_id, item.base_qty)

    const remainingItems = (sale.sale_items || []).filter(
      (i) => i.id !== item.id
    )

    if (remainingItems.length === 0) {
      // If no items left in the bill, delete the entire sale
      const { error } = await supabase.from('sales').delete().eq('id', sale.id)
      if (error) alert('Error deleting sale: ' + error.message)
    } else {
      // Delete only this item and update sale total
      const { error: itemErr } = await supabase
        .from('sale_items')
        .delete()
        .eq('id', item.id)

      if (itemErr) {
        alert('Error removing item: ' + itemErr.message)
        setProcessing(false)
        return
      }

      const newTotal = remainingItems.reduce(
        (sum, i) => sum + Number(i.line_total || 0),
        0
      )

      const { error: saleErr } = await supabase
        .from('sales')
        .update({ total: Number(newTotal.toFixed(2)) })
        .eq('id', sale.id)

      if (saleErr) alert('Error updating sale total: ' + saleErr.message)
    }

    await fetchSales()
    setProcessing(false)
  }

  // 2. Delete an entire sale and restore all items' stock
  async function handleDeleteEntireSale(sale) {
    if (
      !window.confirm(
        `Delete entire sale ${sale.receipt_no} and restore ALL items back to stock?`
      )
    ) {
      return
    }

    setProcessing(true)

    for (const item of sale.sale_items || []) {
      await restoreProductStock(item.product_id, item.base_qty)
    }

    const { error } = await supabase.from('sales').delete().eq('id', sale.id)
    if (error) {
      alert('Error deleting sale: ' + error.message)
    } else {
      setActiveSaleId(null)
    }

    await fetchSales()
    setProcessing(false)
  }

  const activeSale = sales.find((s) => s.id === activeSaleId)

  const filteredSales = sales.filter((sale) => {
    const localDate = new Date(sale.created_at).toLocaleDateString('en-CA')
    const matchesDate = !dateFilter || localDate === dateFilter

    const q = search.toLowerCase()
    const matchesSearch =
      !q ||
      sale.receipt_no.toLowerCase().includes(q) ||
      (sale.sale_items || []).some((item) =>
        item.product_name.toLowerCase().includes(q)
      )

    return matchesDate && matchesSearch
  })

  const filteredTotal = filteredSales.reduce(
    (sum, s) => sum + Number(s.total || 0),
    0
  )

  return (
    <div>
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-stone-900">
            Sales History
          </h2>
          <p className="text-sm text-stone-500">
            Review bills, handle item returns, or cancel a sale.
          </p>
        </div>

        <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900">
          {filteredSales.length} bill(s) · {formatMoney(filteredTotal)}
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm sm:w-auto"
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search receipt # or product name..."
          className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm sm:flex-1"
        />
        {(dateFilter || search) && (
          <button
            onClick={() => {
              setDateFilter('')
              setSearch('')
            }}
            className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-600 hover:bg-stone-100"
          >
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <p className="py-10 text-center text-stone-500">Loading sales...</p>
      ) : filteredSales.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 py-12 text-center">
          <p className="font-semibold text-stone-700">No sales found</p>
          <p className="mt-1 text-sm text-stone-500">
            Complete a sale from Counter Mode to see it here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <th className="px-3 py-3">Receipt</th>
                <th className="px-3 py-3">Date &amp; Time</th>
                <th className="px-3 py-3">Items</th>
                <th className="px-3 py-3">Payment</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredSales.map((sale) => (
                <tr key={sale.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-3 font-bold text-stone-900">
                    {sale.receipt_no}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-stone-600">
                    {new Date(sale.created_at).toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-3">
                    {(sale.sale_items || []).map((item) => (
                      <div key={item.id} className="text-stone-700">
                        {item.product_name} × {formatQty(item.qty)} {item.unit}
                      </div>
                    ))}
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">
                      {sale.payment_method}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-bold text-emerald-900">
                    {formatMoney(sale.total)}
                  </td>
                 <td className="whitespace-nowrap px-3 py-3 text-right">
                    <button
                      onClick={() => setInvoiceSale(sale)}
                      className="mr-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      Invoice
                    </button>
                    <button
                      onClick={() => setActiveSaleId(sale.id)}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      Return / Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Return / Delete Sale Modal */}
      {activeSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-bold">
                  Manage Sale {activeSale.receipt_no}
                </h3>
                <p className="text-xs text-stone-500">
                  {new Date(activeSale.created_at).toLocaleString('en-IN')} ·{' '}
                  {activeSale.payment_method}
                </p>
              </div>
              <button
                disabled={processing}
                onClick={() => setActiveSaleId(null)}
                className="rounded-lg px-2 py-1 text-stone-500 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-3">
              {(activeSale.sale_items || []).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <div className="font-semibold text-stone-900">
                      {item.product_name}
                    </div>
                    <div className="text-xs text-stone-500">
                      {formatQty(item.qty)} {item.unit} ·{' '}
                      {formatMoney(item.line_total)}
                    </div>
                  </div>

                  <button
                    disabled={processing}
                    onClick={() => handleReturnItem(activeSale, item)}
                    className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                  >
                    Return Item
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-stone-200 pt-4">
              <span className="text-sm font-semibold text-stone-600">
                Current Bill Total
              </span>
              <span className="text-lg font-extrabold text-emerald-900">
                {formatMoney(activeSale.total)}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <button
                disabled={processing}
                onClick={() => handleDeleteEntireSale(activeSale)}
                className="rounded-xl bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                {processing ? 'Processing...' : 'Delete Entire Sale'}
              </button>

              <button
                disabled={processing}
                onClick={() => setActiveSaleId(null)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {invoiceSale && (
        <InvoiceModal sale={invoiceSale} onClose={() => setInvoiceSale(null)} />
      )}
    </div>
  )
}