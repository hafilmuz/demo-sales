import { Link, Outlet } from "react-router-dom";

export default function CounterLayout() {
  return (
    <div className="min-h-screen bg-stone-100 text-stone-800">
      <header className="flex items-center justify-between gap-2 bg-emerald-950 px-4 py-3 text-white sm:px-6 sm:py-4">
        <div className="flex items-center gap-2.5">
          <span className="font-serif text-base font-bold tracking-wide sm:text-lg">
            ShopFlow
          </span>
          <span className="hidden rounded-full bg-emerald-800 px-2.5 py-0.5 text-xs text-emerald-100 sm:inline-block">
            Quick Billing Counter
          </span>
        </div>
        <Link
          to="/admin"
          className="rounded-lg bg-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/25 sm:px-3.5 sm:text-sm"
        >
          Admin Panel →
        </Link>
      </header>

      <main className="mx-auto max-w-6xl p-3 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
}
