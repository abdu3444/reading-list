// App - the page layout and the routes
import { Routes, Route } from 'react-router'
import BooksPage from './pages/BooksPage.jsx'

function App() {
  return (
    <div className="container">
      <h1>Reading List</h1>
      <Routes>
        <Route path="/" element={<BooksPage />} />
      </Routes>
    </div>
  )
}

export default App
