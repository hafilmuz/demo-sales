import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatMoney, formatQty, fromBase } from '../lib/units'

export default function DashboardPage() {
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true)

      // Fetch products and sales in parallel
      const [productsRes, salesRes] = await Promise.all([
        supabase.from('products').select('*').order('name', { ascending: true }),
        supabase
          .from('sales')
          .select('*, sale_items(product_id)')
          .order('created_at', { ascending: false }),
      ])

      if (productsRes.error) {
        alert('Error loading products: ' + productsRes.error.message)
      } else {
        setProducts(productsRes.data || [])
      }

      if (salesRes.error) {
        alert('Error loading sales: ' + salesRes.error.message)
      } else {
        setSales(salesRes.data || [])
      }

      setLoading(false)
    }

    loadDashboard()
  }, [])

  if (loading) {
    return <p className="py-10 text-center text-stone-500">Loading dashboard...</p>
  }

  // Compute today's numbers (in local timezone)
  const todayKey = new Date().toLocaleDateString('en-CA')
  const todaySales = sales.filter(
    (s) => new Date(s.created_at).toLocaleDateString('en-CA') === todayKey
  )

  const todayTotal = todaySales.reduce((sum, s) => sum + Number(s.total || 0), 0)
  const todayUniqueProducts = new Set(
    todaySales.flatMap((s) => (s.sale_items || []).map((i) => i.product_id))
  ).size

  const lowStock = products.filter((p) => p.stock_base <= p.low_base)
  const recentSales = sales.slice(0, 5)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="font-serif text-xl font-bold text-stone-900">Dashboard</h2>
        <p className="text-sm text-stone-500">
          {new Date().toLocaleDateString('en-IN', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </p>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-medium text-stone-500">Today&apos;s Sales</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">
            {formatMoney(todayTotal)}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {todaySales.length} transaction(s)
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-medium text-stone-500">Products Listed</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {products.length}
          </p>
          <p className="mt-1 text-xs text-stone-500">Across all categories</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-medium text-stone-500">Low Stock</p>
          <p
            className={`mt-1 text-2xl font-extrabold ${
              lowStock.length > 0 ? 'text-amber-700' : 'text-stone-900'
            }`}
          >
            {lowStock.length}
          </p>
          <p className="mt-1 text-xs text-stone-500">Need attention</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-medium text-stone-500">
            Products Sold Today
          </p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {todayUniqueProducts}
          </p>
          <p className="mt-1 text-xs text-stone-500">Unique items billed</p>
        </div>
      </div>

      {/* Quick Actions & Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <div className="rounded-2xl border border-stone-200 p-5">
          <h3 className="mb-4 font-serif text-lg font-bold">Quick Actions</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link
              to="/sale"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left hover:bg-emerald-100"
            >
              <div className="font-bold text-emerald-900">+ Record Sale</div>
              <div className="mt-1 text-xs text-emerald-700">
                Open dedicated billing page
              </div>
            </Link>

            <Link
              to="/admin/products"
              className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-left hover:bg-stone-100"
            >
              <div className="font-bold text-stone-900">Products</div>
              <div className="mt-1 text-xs text-stone-500">
                Add or edit items
              </div>
            </Link>

            <Link
              to="/admin/inventory"
              className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-left hover:bg-stone-100"
            >
              <div className="font-bold text-stone-900">Update Stock</div>
              <div className="mt-1 text-xs text-stone-500">
                Receive new stock
              </div>
            </Link>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="rounded-2xl border border-stone-200 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold">Stock Alerts</h3>
            <Link
              to="/admin/inventory"
              className="text-xs font-semibold text-emerald-800 hover:underline"
            >
              View all →
            </Link>
          </div>

          {lowStock.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-500">
              All products are above their alert level.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {lowStock.slice(0, 5).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <span className="font-medium text-stone-800">{p.name}</span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    {formatQty(fromBase(p.stock_base, p.stock_unit))}{' '}
                    {p.stock_unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Sales */}
      <div className="rounded-2xl border border-stone-200 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-serif text-lg font-bold">Recent Sales</h3>
          <Link
            to="/admin/history"
            className="text-xs font-semibold text-emerald-800 hover:underline"
          >
            See history →
          </Link>
        </div>

        {recentSales.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">
            No sales yet. Record your first sale to see it here.
          </p>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <th className="py-2">Receipt</th>
                <th className="py-2">Time</th>
                <th className="py-2">Payment</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {recentSales.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 font-semibold text-stone-900">
                    {s.receipt_no}
                  </td>
                  <td className="py-2.5 text-stone-500">
                    {new Date(s.created_at).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 text-stone-600">{s.payment_method}</td>
                  <td className="py-2.5 text-right font-bold text-emerald-900">
                    {formatMoney(s.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
           </div>
        )}
      </div>
    </div>
  )
}