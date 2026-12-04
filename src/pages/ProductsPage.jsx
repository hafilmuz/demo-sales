import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  STOCK_UNITS,
  formatMoney,
  formatQty,
  fromBase,
  toBase,
  unitsFor,
} from '../lib/units'

export default function ProductsPage() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)

  // Search & Filter states
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  // Product Modal & Form states
  const [showModal, setShowModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [stockUnit, setStockUnit] = useState('kg')
  const [priceUnit, setPriceUnit] = useState('kg')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [lowAlert, setLowAlert] = useState('2')
  const [code, setCode] = useState('')

  // Category Manager Modal states
  const [showCatModal, setShowCatModal] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [catSaving, setCatSaving] = useState(false)

  // Fetch both products and categories in parallel
  async function fetchData() {
    setLoading(true)
    const [prodRes, catRes] = await Promise.all([
      supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name', { ascending: true }),
    ])

    if (prodRes.error) {
      alert('Failed to load products: ' + prodRes.error.message)
    } else {
      setProducts(prodRes.data || [])
    }

    if (catRes.error) {
      alert('Failed to load categories: ' + catRes.error.message)
    } else {
      setCategories(catRes.data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  function handleStockUnitChange(newUnit) {
    setStockUnit(newUnit)
    setPriceUnit(newUnit)
  }

  function openAddModal() {
    setEditingProduct(null)
    setName('')
    setCategory(categories[0]?.name || 'Other')
    setStockUnit('kg')
    setPriceUnit('kg')
    setPrice('')
    setStock('')
    setLowAlert('2')
    setCode('')
    setShowModal(true)
  }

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

  async function handleSaveProduct(e) {
    e.preventDefault()
    setSaving(true)

    if (editingProduct) {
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
    fetchData()
  }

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

    fetchData()
  }

  // Add a new category to Supabase
  async function handleAddCategory(e) {
    e.preventDefault()
    const trimmed = newCategory.trim()
    if (!trimmed) return

    setCatSaving(true)
    const { error } = await supabase
      .from('categories')
      .insert([{ name: trimmed }])

    setCatSaving(false)

    if (error) {
      if (error.code === '23505') {
        alert('This category already exists.')
      } else {
        alert('Error adding category: ' + error.message)
      }
      return
    }

    setNewCategory('')
    fetchData()
  }

  // Delete a category from Supabase
  async function handleDeleteCategory(cat) {
    if (
      !window.confirm(
        `Delete category "${cat.name}"? Existing products will keep their current label until edited.`
      )
    ) {
      return
    }

    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', cat.id)

    if (error) {
      alert('Error deleting category: ' + error.message)
      return
    }

    if (categoryFilter === cat.name) setCategoryFilter('')
    fetchData()
  }

  const filteredProducts = products.filter((p) => {
    const q = search.toLowerCase()
    const matchesText =
      p.name.toLowerCase().includes(q) ||
      (p.code || '').toLowerCase().includes(q)
    const matchesCategory = !categoryFilter || p.category === categoryFilter
    return matchesText && matchesCategory
  })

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
            Manage your shop items, categories, prices, and units.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowCatModal(true)}
            className="rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-100"
          >
            Manage Categories
          </button>
          <button
            onClick={openAddModal}
            className="rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            + Add Product
          </button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product name or code..."
          className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm sm:flex-1"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm sm:w-auto"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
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
                    <td className="whitespace-nowrap px-3 py-3 font-medium">
                      {formatMoney(p.price)} / {p.price_unit}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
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
                    <td className="whitespace-nowrap px-3 py-3 text-right">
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

      {/* Add / Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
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

            <form
              onSubmit={handleSaveProduct}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
            >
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
                  {category &&
                    !categories.some((c) => c.name === category) && (
                      <option value={category}>{category}</option>
                    )}
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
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

              <div className="mt-3 flex justify-end gap-2 sm:col-span-2">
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

      {/* Manage Categories Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold">Manage Categories</h3>
              <button
                onClick={() => setShowCatModal(false)}
                className="rounded-lg px-2 py-1 text-stone-500 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="mb-4 flex gap-2">
              <input
                required
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="New category name (e.g. Dry fruits)"
                className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={catSaving}
                className="rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {catSaving ? '...' : 'Add'}
              </button>
            </form>

            <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-3">
              {categories.length === 0 ? (
                <p className="py-6 text-center text-sm text-stone-500">
                  No categories yet. Add one above.
                </p>
              ) : (
                categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <span className="font-medium text-stone-800">
                      {cat.name}
                    </span>
                    <button
                      onClick={() => handleDeleteCategory(cat)}
                      className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setShowCatModal(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}