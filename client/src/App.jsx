// App - the page layout and the routes
import { Routes, Route, Link } from 'react-router'
import NavBar from './components/NavBar.jsx'
import ProtectedRoute from './auth/ProtectedRoute.jsx'
import BooksPage from './pages/BooksPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import NewBookPage from './pages/NewBookPage.jsx'

function App() {
  return (
    <div className="container">
      <NavBar />
      <Routes>
        <Route path="/" element={<BooksPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/books/new"
          element={
            <ProtectedRoute>
              <NewBookPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<p>Page not found. <Link to="/">Back to the books</Link></p>} />
      </Routes>
    </div>
  )
}

export default App
