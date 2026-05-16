
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { TransactionProvider } from './context/TransactionContext.jsx'
import CheckoutPage   from './pages/CheckoutPage.jsx'
import DashboardPage  from './pages/DashboardPage.jsx'

export default function App() {
  return (
    <TransactionProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/"          element={<CheckoutPage />}  />
          <Route path="/dashboard" element={<DashboardPage />} />
        </Routes>
      </BrowserRouter>
    </TransactionProvider>
  )
}

