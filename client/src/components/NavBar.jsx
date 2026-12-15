// NavBar - links, and who is logged in
import { Link, NavLink } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'

function NavBar() {
  const { user, status, logout } = useAuth()

  return (
    <nav className="navbar">
      <Link to="/" className="brand">Reading List</Link>
      <NavLink to="/" end>Books</NavLink>
      {user && <NavLink to="/books/new">Add a book</NavLink>}
      <span className="spacer" />
      {status === 'checking' && <span className="muted">…</span>}
      {user && (
        <>
          <span className="muted">
            {user.name}{user.role === 'admin' && ' (admin)'}
          </span>
          <button onClick={logout}>Log out</button>
        </>
      )}
      {status === 'guest' && (
        <>
          <NavLink to="/login">Log in</NavLink>
          <NavLink to="/register">Register</NavLink>
        </>
      )}
    </nav>
  )
}

export default NavBar
