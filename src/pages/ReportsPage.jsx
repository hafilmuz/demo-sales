import { useEffect, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "../lib/supabase";
import { formatMoney, formatQty } from "../lib/units";

export default function ReportsPage() {
  const todayKey = new Date().toLocaleDateString("en-CA");

  const [sales, setSales] = useState([]);
  const [productCount, setProductCount] = useState(0);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadReportData() {
      setLoading(true);
      const [salesRes, productsRes] = await Promise.all([
        supabase
          .from("sales")
          .select("*, sale_items(*)")
          .order("created_at", { ascending: false }),
        supabase.from("products").select("id", { count: "exact", head: true }),
      ]);

      if (salesRes.error) {
        alert("Failed to load sales: " + salesRes.error.message);
      } else {
        setSales(salesRes.data || []);
      }

      if (!productsRes.error) {
        setProductCount(productsRes.count || 0);
      }

      setLoading(false);
    }

    loadReportData();
  }, []);

  // Filter sales by selectedDate (or show all if selectedDate is empty)
  const filteredSales = sales.filter((s) => {
    if (!selectedDate) return true;
    const localDate = new Date(s.created_at).toLocaleDateString("en-CA");
    return localDate === selectedDate;
  });

  // Flatten bills into one-by-one item rows
  const itemRows = filteredSales.flatMap((sale) =>
    (sale.sale_items || []).map((item) => ({
      id: item.id,
      saleId: sale.receipt_no,
      dateTime: new Date(sale.created_at).toLocaleString("en-IN"),
      product: item.product_name,
      qtyText: `${formatQty(item.qty)} ${item.unit}`,
      unitPrice: Number(item.unit_price || 0),
      priceUnit: item.price_unit,
      lineTotal: Number(item.line_total || 0),
      payment: sale.payment_method,
    })),
  );

  const totalRevenue = filteredSales.reduce(
    (sum, s) => sum + Number(s.total || 0),
    0,
  );

  // Last 7 days bar chart data
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const key = d.toLocaleDateString("en-CA");
    const dayTotal = sales
      .filter((s) => new Date(s.created_at).toLocaleDateString("en-CA") === key)
      .reduce((sum, s) => sum + Number(s.total || 0), 0);

    return {
      key,
      label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      value: dayTotal,
    };
  });
  const maxDayValue = Math.max(1, ...last7Days.map((d) => d.value));

  // Export PDF
  function handleExportPDF() {
    if (itemRows.length === 0) {
      alert("No sales items to export for this date.");
      return;
    }

    const doc = new jsPDF();
    const dateLabel = selectedDate || "All Dates";

    // Header
    doc.setFontSize(16);
    doc.text("ShopFlow - Sales Report", 14, 18);

    doc.setFontSize(10);
    doc.setTextColor(90);
    doc.text(`Date: ${dateLabel}`, 14, 26);
    doc.text(
      `Bills: ${filteredSales.length}   |   Items Sold: ${itemRows.length}`,
      14,
      32,
    );
    doc.text(`Grand Total: Rs. ${totalRevenue.toFixed(2)}`, 14, 38);

    // Note: We use "Rs." in PDF because standard PDF fonts don't support the ₹ symbol
    autoTable(doc, {
      startY: 45,
      head: [
        [
          "Date & Time",
          "Sale ID",
          "Product",
          "Qty",
          "Rate",
          "Total (Rs.)",
          "Pay",
        ],
      ],
      body: itemRows.map((row) => [
        row.dateTime,
        row.saleId,
        row.product,
        row.qtyText,
        `${row.unitPrice.toFixed(2)}/${row.priceUnit}`,
        row.lineTotal.toFixed(2),
        row.payment,
      ]),
      foot: [
        ["", "", "", "", "Grand Total", `Rs. ${totalRevenue.toFixed(2)}`, ""],
      ],
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [24, 59, 42] },
      footStyles: {
        fillColor: [240, 244, 241],
        textColor: [20, 20, 20],
        fontStyle: "bold",
      },
    });

    doc.save(`ShopFlow-sales-${selectedDate || "all"}.pdf`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-stone-900">
            Sales Reports
          </h2>
          <p className="text-sm text-stone-500">
            View daily itemized sales and export to PDF.
          </p>
        </div>

        <button
          onClick={handleExportPDF}
          disabled={itemRows.length === 0}
          className="rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
        >
          Export PDF Report
        </button>
      </div>

      {/* Date Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
        />
        <button
          onClick={() => setSelectedDate(todayKey)}
          className={`rounded-xl border px-3.5 py-2 text-sm font-medium ${
            selectedDate === todayKey
              ? "border-emerald-800 bg-emerald-50 text-emerald-900"
              : "border-stone-300 text-stone-700 hover:bg-stone-100"
          }`}
        >
          Today
        </button>
        <button
          onClick={() => setSelectedDate("")}
          className={`rounded-xl border px-3.5 py-2 text-sm font-medium ${
            selectedDate === ""
              ? "border-emerald-800 bg-emerald-50 text-emerald-900"
              : "border-stone-300 text-stone-700 hover:bg-stone-100"
          }`}
        >
          All Dates
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-medium text-stone-500">
            {selectedDate ? `Sales (${selectedDate})` : "Total Sales (All)"}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">
            {formatMoney(totalRevenue)}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-medium text-stone-500">Bills / Invoices</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {filteredSales.length}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-medium text-stone-500">Items Sold</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {itemRows.length}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-medium text-stone-500">
            Catalogue Products
          </p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {productCount}
          </p>
        </div>
      </div>

      {/* Item-by-Item Table (Matches the PDF export) */}
      <div className="rounded-2xl border border-stone-200 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-serif text-lg font-bold">
            Itemized Sales Breakdown
          </h3>
          <span className="text-xs text-stone-500">
            {itemRows.length} line item(s)
          </span>
        </div>

        {loading ? (
          <p className="py-10 text-center text-stone-500">Loading report...</p>
        ) : itemRows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-200 py-10 text-center text-sm text-stone-500">
            No sales recorded for {selectedDate || "any date"}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                  <th className="px-3 py-3">Date &amp; Time</th>
                  <th className="px-3 py-3">Sale ID</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Qty</th>
                  <th className="px-3 py-3">Rate</th>
                  <th className="px-3 py-3">Payment</th>
                  <th className="px-3 py-3 text-right">Total Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {itemRows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2.5 text-stone-500">
                      {row.dateTime}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-stone-800">
                      {row.saleId}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-stone-900">
                      {row.product}
                    </td>
                    <td className="px-3 py-2.5">{row.qtyText}</td>
                    <td className="px-3 py-2.5 text-stone-600">
                      {formatMoney(row.unitPrice)} / {row.priceUnit}
                    </td>
                    <td className="px-3 py-2.5 text-stone-600">
                      {row.payment}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-emerald-900">
                      {formatMoney(row.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Last 7 Days Chart */}
      <div className="rounded-2xl border border-stone-200 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-serif text-lg font-bold">Sales by Day</h3>
          <span className="text-xs text-stone-500">Last 7 days</span>
        </div>

        <div className="space-y-3">
          {last7Days.map((day) => (
            <div
              key={day.key}
              className="grid grid-cols-[65px_1fr_95px] items-center gap-3 text-sm"
            >
              <span className="text-stone-500">{day.label}</span>
              <div className="h-2.5 overflow-hidden rounded-full bg-stone-100">
                <div
                  className="h-full rounded-full bg-emerald-800"
                  style={{ width: `${(day.value / maxDayValue) * 100}%` }}
                />
              </div>
              <span className="text-right font-semibold text-stone-800">
                {formatMoney(day.value)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
