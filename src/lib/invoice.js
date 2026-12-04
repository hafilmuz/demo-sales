import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatQty } from './units'

// Edit your shop details in this one place
export const SHOP_INFO = {
  name: 'ShopFlow Store',
  tagline: 'Quality Spices & Retail Provisions',
  phone: '+91 98765 43210',
  address: 'Main Market Road',
}

// 1. Download A4 PDF Invoice
export function downloadA4InvoicePDF(sale) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm' })
  const items = sale.sale_items || []
  const dateText = new Date(sale.created_at).toLocaleString('en-IN')

  // Left: Shop Header
  doc.setFontSize(18)
  doc.setTextColor(22, 58, 42)
  doc.text(SHOP_INFO.name, 14, 20)

  doc.setFontSize(9.5)
  doc.setTextColor(90)
  doc.text(SHOP_INFO.tagline, 14, 26)
  doc.text(`${SHOP_INFO.address}  |  Ph: ${SHOP_INFO.phone}`, 14, 31)

  // Right: Invoice Details
  doc.setFontSize(14)
  doc.setTextColor(20)
  doc.text('INVOICE', 196, 20, { align: 'right' })

  doc.setFontSize(9.5)
  doc.setTextColor(80)
  doc.text(`Receipt No: ${sale.receipt_no}`, 196, 26, { align: 'right' })
  doc.text(`Date: ${dateText}`, 196, 31, { align: 'right' })
  doc.text(`Payment: ${sale.payment_method}`, 196, 36, { align: 'right' })

  // Divider line
  doc.setDrawColor(220)
  doc.line(14, 41, 196, 41)

  // Itemized Table
  autoTable(doc, {
    startY: 46,
    head: [['#', 'Item Description', 'Qty', 'Rate (Rs.)', 'Amount (Rs.)']],
    body: items.map((item, idx) => [
      idx + 1,
      item.product_name,
      `${formatQty(item.qty)} ${item.unit}`,
      `${Number(item.unit_price).toFixed(2)} / ${item.price_unit}`,
      Number(item.line_total).toFixed(2),
    ]),
    foot: [
      ['', '', '', 'Grand Total', `Rs. ${Number(sale.total).toFixed(2)}`],
    ],
    styles: { fontSize: 10, cellPadding: 3.5 },
    headStyles: { fillColor: [24, 59, 42] },
    footStyles: {
      fillColor: [240, 244, 241],
      textColor: [20, 20, 20],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 12 },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
  })

  const finalY = doc.lastAutoTable?.finalY || 120
  doc.setFontSize(9.5)
  doc.setTextColor(110)
  doc.text('Thank you for shopping with us!', 105, finalY + 14, {
    align: 'center',
  })

  doc.save(`Invoice-${sale.receipt_no}.pdf`)
}

// 2. Build plain text bill for WhatsApp / SMS sharing
export function buildBillText(sale) {
  const items = sale.sale_items || []
  const dateText = new Date(sale.created_at).toLocaleString('en-IN')

  const itemLines = items
    .map(
      (i) =>
        `• ${i.product_name} (${formatQty(i.qty)} ${i.unit}) - Rs. ${Number(
          i.line_total
        ).toFixed(2)}`
    )
    .join('\n')

  return [
    `*${SHOP_INFO.name}*`,
    `Receipt: ${sale.receipt_no}`,
    `Date: ${dateText}`,
    `----------------------------`,
    itemLines,
    `----------------------------`,
    `*Total: Rs. ${Number(sale.total).toFixed(2)}* (${sale.payment_method})`,
    `Thank you for shopping with us!`,
  ].join('\n')
}

// 3. Build WhatsApp share link
export function buildWhatsAppUrl(sale, rawPhone = '') {
  const digits = rawPhone.replace(/\D/g, '')
  // If 10-digit Indian number is entered, add country code 91
  const fullPhone = digits.length === 10 ? `91${digits}` : digits
  const message = encodeURIComponent(buildBillText(sale))

  return fullPhone
    ? `https://wa.me/${fullPhone}?text=${message}`
    : `https://wa.me/?text=${message}`
}