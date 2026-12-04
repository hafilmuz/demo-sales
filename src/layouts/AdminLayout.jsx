import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";

const navItems = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/admin/products", label: "Products" },
  { to: "/admin/inventory", label: "Inventory" },
  { to: "/admin/sale", label: "New Sale" },
  { to: "/admin/history", label: "Sales History" },
  { to: "/admin/reports", label: "Reports" },
];

export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-stone-100 text-stone-800">
      {/* Dark backdrop on mobile when menu is open */}
      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
        />
      )}

      {/* Sidebar (Slide-in drawer on mobile, fixed sidebar on desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col bg-emerald-950 p-5 text-white transition-transform duration-200 md:static md:w-60 md:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-8 flex items-start justify-between px-2">
          <div>
            <h1 className="font-serif text-xl font-bold tracking-wide">
              ShopFlow
            </h1>
            <p className="mt-1 text-[10px] tracking-widest text-emerald-300">
              SPICES &amp; CONDIMENTS
            </p>
          </div>
          <button
            onClick={() => setMenuOpen(false)}
            className="rounded-lg px-2 py-1 text-emerald-200 hover:bg-white/10 md:hidden"
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <nav className="flex flex-col gap-1.5">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-white/15 text-white"
                    : "text-emerald-100/80 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto pt-6">
          <Link
            to="/sale"
            onClick={() => setMenuOpen(false)}
            className="block rounded-lg border border-emerald-700 bg-emerald-900 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Open Counter Mode →
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-6 lg:p-8">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen(true)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold text-stone-700 hover:bg-stone-50 md:hidden"
              aria-label="Open menu"
            >
              ☰
            </button>
            <div>
              <p className="text-[11px] font-bold tracking-widest text-amber-600">
                ADMIN PANEL
              </p>
              <p className="font-serif text-base font-bold text-stone-900 md:hidden">
                ShopFlow
              </p>
            </div>
          </div>

          <Link
            to="/sale"
            className="rounded-xl bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 sm:px-4 sm:py-2.5 sm:text-sm"
          >
            + New Sale
          </Link>
        </header>

        <main className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
