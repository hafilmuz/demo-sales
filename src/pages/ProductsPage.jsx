import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  CATEGORIES,
  STOCK_UNITS,
  formatMoney,
  formatQty,
  fromBase,
  toBase,
  unitsFor,
} from '../lib/units'

export default function ProductsPage() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  // Search & Filter states
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  // Modal & Form states
  const [showModal, setShowModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [stockUnit, setStockUnit] = useState('kg')
  const [priceUnit, setPriceUnit] = useState('kg')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [lowAlert, setLowAlert] = useState('2')
  const [code, setCode] = useState('')

  // 1. Fetch all products from Supabase
  async function fetchProducts() {
    setLoading(true)
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      alert('Failed to load products: ' + error.message)
    } else {
      setProducts(data || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchProducts()
  }, [])

  function handleStockUnitChange(newUnit) {
    setStockUnit(newUnit)
    setPriceUnit(newUnit)
  }

  // Open modal in "Add" mode
  function openAddModal() {
    setEditingProduct(null)
    setName('')
    setCategory(CATEGORIES[0])
    setStockUnit('kg')
    setPriceUnit('kg')
    setPrice('')
    setStock('')
    setLowAlert('2')
    setCode('')
    setShowModal(true)
  }

  // Open modal in "Edit" mode
  function openEditModal(product) {
    setEditingProduct(product)
    setName(product.name)
    setCategory(product.category)
    setStockUnit(product.stock_unit)
    setPriceUnit(product.price_unit)
    setPrice(String(product.price))
    setStock(String(fromBase(product.stock_base, product.stock_unit)))
    setLowAlert(String(fromBase(product.low_base, product.stock_unit)))
    setCode(product.code || '')
    setShowModal(true)
  }

  // 2. Save (Insert OR Update)
  async function handleSaveProduct(e) {
    e.preventDefault()
    setSaving(true)

    if (editingProduct) {
      // Update existing product (stock_base is managed in Inventory)
      const { error } = await supabase
        .from('products')
        .update({
          name: name.trim(),
          category,
          code: code.trim() || null,
          stock_unit: stockUnit,
          price_unit: priceUnit,
          price: Number(price),
          low_base: toBase(lowAlert, stockUnit),
        })
        .eq('id', editingProduct.id)

      setSaving(false)
      if (error) {
        alert('Error updating product: ' + error.message)
        return
      }
    } else {
      // Insert new product
      const { error } = await supabase.from('products').insert([
        {
          name: name.trim(),
          category,
          code: code.trim() || null,
          stock_unit: stockUnit,
          price_unit: priceUnit,
          price: Number(price),
          stock_base: toBase(stock, stockUnit),
          low_base: toBase(lowAlert, stockUnit),
        },
      ])

      setSaving(false)
      if (error) {
        alert('Error adding product: ' + error.message)
        return
      }
    }

    setShowModal(false)
    fetchProducts()
  }

  // 3. Delete product
  async function handleDeleteProduct(product) {
    if (!window.confirm(`Delete "${product.name}"?`)) return

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', product.id)

    if (error) {
      alert(
        'Cannot delete this product (it may already be part of saved sales).'
      )
      return
    }

    fetchProducts()
  }

  // Derived filtered list (runs automatically when search/category/products change)
  const filteredProducts = products.filter((p) => {
    const q = search.toLowerCase()
    const matchesText =
      p.name.toLowerCase().includes(q) ||
      (p.code || '').toLowerCase().includes(q)
    const matchesCategory = !categoryFilter || p.category === categoryFilter
    return matchesText && matchesCategory
  })

  // When editing, only allow units from the same unit group (e.g. kg/g/mg)
  const availableStockUnits = editingProduct
    ? unitsFor(editingProduct.stock_unit)
    : STOCK_UNITS

  return (
    <div>
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-stone-900">
            Product Catalogue
          </h2>
          <p className="text-sm text-stone-500">
            Manage your shop items, prices, and units.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          + Add Product
        </button>
      </div>

      {/* Search & Category Filter */}
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product name or code..."
          className="w-full sm:flex-1 rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full sm:w-auto rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Product Table */}
      {loading ? (
        <p className="py-10 text-center text-stone-500">Loading products...</p>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 py-12 text-center">
          <p className="font-semibold text-stone-700">No products found</p>
          <p className="mt-1 text-sm text-stone-500">
            Try changing your search or add a new product.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <th className="px-3 py-3">Product</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3">Selling Price</th>
                <th className="px-3 py-3">Available Stock</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredProducts.map((p) => {
                const isLow = p.stock_base <= p.low_base
                const displayStock = fromBase(p.stock_base, p.stock_unit)

                return (
                  <tr key={p.id}>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-stone-900">{p.name}</div>
                      <div className="text-xs text-stone-400">
                        {p.code || 'No code'}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-stone-600">{p.category}</td>
                    <td className="px-3 py-3 font-medium">
                      {formatMoney(p.price)} / {p.price_unit}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {formatQty(displayStock)} {p.stock_unit}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEditModal(p)}
                        className="mr-2 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(p)}
                        className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg px-2 py-1 text-stone-500 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Product Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Black Pepper"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Stock Unit *
                </label>
                <select
                  value={stockUnit}
                  onChange={(e) => handleStockUnitChange(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  {availableStockUnits.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Selling Price (₹) *
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Price is per *
                </label>
                <select
                  value={priceUnit}
                  onChange={(e) => setPriceUnit(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  {unitsFor(stockUnit).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              {!editingProduct && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    Opening Stock ({stockUnit}) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.001"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className={editingProduct ? 'sm:col-span-2' : ''}>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Low Stock Alert ({stockUnit})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={lowAlert}
                  onChange={(e) => setLowAlert(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Product Code (optional)
                </label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. SP-001"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2 mt-3 flex justify-end gap-2">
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
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}