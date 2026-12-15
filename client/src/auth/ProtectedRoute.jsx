// ProtectedRoute - shows its children only to a logged-in user (and the right role).
// Guests are sent to /login and come back here after logging in.
import { Navigate, useLocation } from 'react-router'
import { useAuth } from './AuthContext.jsx'

function ProtectedRoute({ children, role }) {
  const { user, status } = useAuth()
  const location = useLocation()

  // the saved token is still being checked: do not redirect yet
  if (status === 'checking') return <p>Checking your session...</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (role && user.role !== role) return <p className="error">This page is only for: {role}.</p>
  return children
}

export default ProtectedRoute
