import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AdminLayout from './layouts/AdminLayout'
import CounterLayout from './layouts/CounterLayout'
import DashboardPage from './pages/DashboardPage'
import HistoryPage from './pages/HistoryPage'
import InventoryPage from './pages/InventoryPage'
import NewSalePage from './pages/NewSalePage'
import ProductsPage from './pages/ProductsPage'
import ReportsPage from './pages/ReportsPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Dedicated separate Sales Page */}
        <Route path="/sale" element={<CounterLayout />}>
          <Route index element={<NewSalePage />} />
        </Route>

        {/* Admin Area */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="sale" element={<NewSalePage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="reports" element={<ReportsPage />} />
        </Route>

        {/* Default route */}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  )
}