import { useState } from 'react'
import {
  SHOP_INFO,
  buildBillText,
  buildWhatsAppUrl,
  downloadA4InvoicePDF,
} from '../lib/invoice'
import { formatMoney, formatQty } from '../lib/units'

export default function InvoiceModal({ sale, onClose }) {
  const [phone, setPhone] = useState('')
  const [copied, setCopied] = useState(false)

  if (!sale) return null

  const items = sale.sale_items || []

  function handleCopyText() {
    navigator.clipboard.writeText(buildBillText(sale))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
        {/* Top Modal Controls (hidden when printing) */}
        <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
          <h3 className="font-serif text-lg font-bold text-stone-900">
            Invoice {sale.receipt_no}
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-stone-500 hover:bg-stone-100"
          >
            ✕
          </button>
        </div>

        {/* Printable A4 Invoice Area */}
        <div
          id="invoice-print-area"
          className="rounded-xl border border-stone-200 bg-white p-5 sm:p-8"
        >
          {/* Invoice Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
            <div>
              <h2 className="font-serif text-2xl font-bold text-emerald-950">
                {SHOP_INFO.name}
              </h2>
              <p className="text-xs text-stone-500">{SHOP_INFO.tagline}</p>
              <p className="mt-1 text-xs text-stone-500">
                {SHOP_INFO.address} · Ph: {SHOP_INFO.phone}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs font-bold tracking-widest text-amber-600">
                INVOICE
              </p>
              <p className="text-sm font-bold text-stone-900">
                {sale.receipt_no}
              </p>
              <p className="text-xs text-stone-500">
                {new Date(sale.created_at).toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-stone-600">
                Payment: <b>{sale.payment_method}</b>
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Item</th>
                  <th className="py-2 pr-2">Qty</th>
                  <th className="py-2 pr-2 text-right">Rate</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="py-2.5 pr-2 text-stone-400">{idx + 1}</td>
                    <td className="py-2.5 pr-2 font-medium text-stone-900">
                      {item.product_name}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-2 text-stone-700">
                      {formatQty(item.qty)} {item.unit}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-2 text-right text-stone-600">
                      {formatMoney(item.unit_price)}/{item.price_unit}
                    </td>
                    <td className="whitespace-nowrap py-2.5 text-right font-semibold text-stone-900">
                      {formatMoney(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Grand Total */}
          <div className="mt-4 flex items-center justify-between border-t-2 border-stone-200 pt-3">
            <span className="text-sm font-bold text-stone-700">
              Grand Total
            </span>
            <span className="text-xl font-extrabold text-emerald-900">
              {formatMoney(sale.total)}
            </span>
          </div>

          <p className="mt-6 text-center text-xs text-stone-400">
            Thank you for shopping with us!
          </p>
        </div>

        {/* Share to WhatsApp / Phone Number */}
        <div className="mt-4 rounded-xl bg-stone-50 p-3.5">
          <label className="mb-1.5 block text-xs font-semibold text-stone-600">
            Share to Customer WhatsApp / Phone (optional)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter 10-digit mobile number (or leave blank)"
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm sm:flex-1"
            />
            <a
              href={buildWhatsAppUrl(sale, phone)}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-emerald-700 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Share on WhatsApp
            </a>
          </div>
        </div>

        {/* Print, Save PDF & Copy Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => window.print()}
              className="rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Print A4
            </button>
            <button
              onClick={() => downloadA4InvoicePDF(sale)}
              className="rounded-xl border border-emerald-800 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              Save A4 PDF
            </button>
            <button
              onClick={handleCopyText}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
            >
              {copied ? 'Copied!' : 'Copy Bill Text'}
            </button>
          </div>

          <button
            onClick={onClose}
            className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}