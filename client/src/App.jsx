// App - the routes. Everything except the login page needs a session.
import { Routes, Route, Navigate } from 'react-router'
import ProtectedRoute from './ProtectedRoute.jsx'
import LoginPage from './pages/LoginPage.jsx'
import BooksPage from './pages/BooksPage.jsx'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<div className="container"><LoginPage /></div>} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <BooksPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
