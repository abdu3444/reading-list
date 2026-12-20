// ProtectedRoute - visitors without a session go to /login and come back
// to the page they asked for after logging in
import { Navigate, useLocation } from 'react-router'
import { useAuth } from './AuthContext.jsx'

function ProtectedRoute({ children }) {
  const { token } = useAuth()
  const location = useLocation()
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}

export default ProtectedRoute
