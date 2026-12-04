import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatQty, fromBase, toBase, unitsFor } from '../lib/units'

export default function InventoryPage() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  // Filter states
  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState('')

  // Receive Stock Modal states
  const [showModal, setShowModal] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [qty, setQty] = useState('')
  const [receiveUnit, setReceiveUnit] = useState('kg')
  const [saving, setSaving] = useState(false)

  async function fetchProducts() {
    setLoading(true)
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('name', { ascending: true })

    if (error) {
      alert('Failed to load inventory: ' + error.message)
    } else {
      setProducts(data || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchProducts()
  }, [])

  function openReceiveModal(product = null) {
    const target = product || products[0]
    if (!target) {
      alert('Please add a product first.')
      return
    }
    setSelectedId(target.id)
    setReceiveUnit(target.stock_unit)
    setQty('')
    setShowModal(true)
  }

  function handleProductChange(newId) {
    setSelectedId(newId)
    const found = products.find((p) => p.id === newId)
    if (found) {
      setReceiveUnit(found.stock_unit)
    }
  }

  const selectedProduct = products.find((p) => p.id === selectedId)

  async function handleReceiveStock(e) {
    e.preventDefault()
    if (!selectedProduct || Number(qty) <= 0) return

    setSaving(true)
    const addedBase = toBase(qty, receiveUnit)
    const updatedBase = Number((Number(selectedProduct.stock_base) + addedBase).toFixed(6))

    const { error } = await supabase
      .from('products')
      .update({ stock_base: updatedBase })
      .eq('id', selectedProduct.id)

    setSaving(false)

    if (error) {
      alert('Error updating stock: ' + error.message)
      return
    }

    setShowModal(false)
    fetchProducts()
  }

  const filtered = products.filter((p) => {
    const matchesName = p.name.toLowerCase().includes(search.toLowerCase())
    const isLow = p.stock_base <= p.low_base
    const matchesStatus =
      stockFilter === 'low' ? isLow : stockFilter === 'ok' ? !isLow : true
    return matchesName && matchesStatus
  })

  return (
    <div>
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-stone-900">
            Inventory &amp; Stock
          </h2>
          <p className="text-sm text-stone-500">
            Monitor stock levels and receive new stock.
          </p>
        </div>
        <button
          onClick={() => openReceiveModal()}
          className="rounded-xl border border-stone-300 bg-stone-100 px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-200"
        >
          + Receive Stock
        </button>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products..."
          className="min-w-[220px] flex-1 rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
        />
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
        >
          <option value="">All stock</option>
          <option value="low">Low stock only</option>
          <option value="ok">In stock</option>
        </select>
      </div>

      {/* Inventory Table */}
      {loading ? (
        <p className="py-10 text-center text-stone-500">Loading inventory...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 py-12 text-center">
          <p className="font-semibold text-stone-700">No matching products</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <th className="px-3 py-3">Product</th>
                <th className="px-3 py-3">Current Stock</th>
                <th className="px-3 py-3">Alert Level</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.map((p) => {
                const isLow = p.stock_base <= p.low_base
                const current = fromBase(p.stock_base, p.stock_unit)
                const alertLvl = fromBase(p.low_base, p.stock_unit)

                return (
                  <tr key={p.id}>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-stone-900">{p.name}</div>
                      <div className="text-xs text-stone-400">{p.category}</div>
                    </td>
                    <td className="px-3 py-3 font-medium">
                      {formatQty(current)} {p.stock_unit}
                    </td>
                    <td className="px-3 py-3 text-stone-500">
                      {formatQty(alertLvl)} {p.stock_unit}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {isLow ? 'Low stock' : 'In stock'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        onClick={() => openReceiveModal(p)}
                        className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        + Add stock
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Receive Stock Modal */}
      {showModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold">Receive Stock</h3>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg px-2 py-1 text-stone-500 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleReceiveStock} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Product *
                </label>
                <select
                  value={selectedId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.stock_unit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Quantity Received *
                  </label>
                  <input
                    required
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Unit *
                  </label>
                  <select
                    value={receiveUnit}
                    onChange={(e) => setReceiveUnit(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  >
                    {unitsFor(selectedProduct.stock_unit).map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="rounded-lg bg-stone-100 p-3 text-xs text-stone-600">
                Current stock:{' '}
                <b>
                  {formatQty(
                    fromBase(
                      selectedProduct.stock_base,
                      selectedProduct.stock_unit
                    )
                  )}{' '}
                  {selectedProduct.stock_unit}
                </b>
                . Any unit you enter will convert automatically.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {saving ? 'Updating...' : 'Update Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}