import { lazy, Suspense, useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './utils/AuthContext'
import { SocketProvider } from './utils/SocketContext'
import AppShell from './components/AppShell'
import { Loader } from './components/ui'

import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'

// Code-split everything behind login so the landing page loads fast on mobile
const Dashboard = lazy(() => import('./pages/Dashboard'))
const PostRide = lazy(() => import('./pages/PostRide'))
const FindRides = lazy(() => import('./pages/FindRides'))
const MyRides = lazy(() => import('./pages/MyRides'))
const RideDetail = lazy(() => import('./pages/RideDetail'))
const Vehicles = lazy(() => import('./pages/Vehicles'))
const Profile = lazy(() => import('./pages/Profile'))
const Payments = lazy(() => import('./pages/Payments'))
const NotificationsPage = lazy(() => import('./pages/Notifications'))
const RideOverview = lazy(() => import('./pages/RideOverview'))
const Reserve = lazy(() => import('./pages/Reserve'))
const Commute = lazy(() => import('./pages/Commute'))
const UserProfile = lazy(() => import('./pages/UserProfile'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'))
const AdminUserDetail = lazy(() => import('./pages/admin/AdminUserDetail'))
const AdminVehicles = lazy(() => import('./pages/admin/AdminVehicles'))
const AdminRides = lazy(() => import('./pages/admin/AdminRides'))
const AdminPayments = lazy(() => import('./pages/admin/AdminPayments'))
const AdminBroadcast = lazy(() => import('./pages/admin/AdminBroadcast'))

function Private({ children, admin = false, userOnly = false }) {
  const { user, loading } = useAuth()
  if (loading) return <Loader />
  if (!user) return <Navigate to="/login" replace />
  if (admin && user.role !== 'admin') return <Navigate to="/dashboard" replace />
  if (userOnly && user.role === 'admin') return <Navigate to="/admin" replace />
  return children
}

function Public({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <Loader />
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />
  return children
}

const U = (el) => <Private userOnly>{el}</Private>
const A = (el) => <Private admin>{el}</Private>

function AnimatedRoutes() {
  const location = useLocation()
  const [shown, setShown] = useState(location)
  const [stage, setStage] = useState('in')

  useEffect(() => {
    if (location.pathname !== shown.pathname) setStage('out')
    else if (location.key !== shown.key) setShown(location)
  }, [location, shown])

  return (
    <div
      className={`page-fade ${stage}`}
      onAnimationEnd={e => {
        if (e.target === e.currentTarget && stage === 'out') { setShown(location); setStage('in') }
      }}
    >
      <Routes location={shown}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Public><Login /></Public>} />
        <Route path="/register" element={<Public><Register /></Public>} />
        <Route path="/about" element={<Navigate to="/" replace />} />

        <Route element={<Private><AppShell /></Private>}>
          <Route path="/dashboard" element={U(<Dashboard />)} />
          <Route path="/commute" element={U(<Commute />)} />
          <Route path="/post" element={U(<PostRide />)} />
          <Route path="/find" element={U(<FindRides />)} />
          <Route path="/rides" element={U(<MyRides />)} />
          <Route path="/rides/:id" element={<RideOverview />} />
          <Route path="/rides/:id/carpool" element={<RideDetail />} />
          <Route path="/rides/:id/reserve" element={U(<Reserve />)} />
          <Route path="/vehicles" element={U(<Vehicles />)} />
          <Route path="/payments" element={U(<Payments />)} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/u/:id" element={<UserProfile />} />

          <Route path="/admin" element={A(<AdminDashboard />)} />
          <Route path="/admin/users" element={A(<AdminUsers />)} />
          <Route path="/admin/users/:id" element={A(<AdminUserDetail />)} />
          <Route path="/admin/vehicles" element={A(<AdminVehicles />)} />
          <Route path="/admin/rides" element={A(<AdminRides />)} />
          <Route path="/admin/payments" element={A(<AdminPayments />)} />
          <Route path="/admin/broadcast" element={A(<AdminBroadcast />)} />
        </Route>

        {/* Old URLs */}
        <Route path="/book" element={<Navigate to="/post" replace />} />
        <Route path="/matches" element={<Navigate to="/find" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <Suspense fallback={<Loader />}>
          <AnimatedRoutes />
        </Suspense>
      </SocketProvider>
    </AuthProvider>
  )
}
