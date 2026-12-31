import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../utils/AuthContext'
import { MenuProvider, ScreenHead } from './Screen'
import BottomNav from './BottomNav'

const TITLES = {
  '/post': 'Offer or request a ride', '/rides': 'My trips', '/payments': 'Payments', '/vehicles': 'Vehicles',
  '/notifications': 'Notifications', '/profile': 'Profile', '/admin': 'Admin overview', '/admin/users': 'Users',
  '/admin/vehicles': 'Vehicle checks', '/admin/rides': 'All rides', '/admin/payments': 'All payments', '/admin/broadcast': 'Broadcast',
}
// These screens draw their own header
const OWN_HEADER = [/^\/dashboard$/, /^\/find$/, /^\/commute$/, /^\/rides\/.+/, /^\/u\/.+/]
// Primary tabs: the bottom nav shows only on these top-level destinations
const TAB_ROUTES = ['/dashboard', '/find', '/post', '/rides', '/profile']

export default function AppShell() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const own = OWN_HEADER.some(rx => rx.test(pathname))
  const showTabs = user.role !== 'admin' && TAB_ROUTES.includes(pathname)

  return (
    <MenuProvider>
      <div className={showTabs ? 'has-bottom-nav' : ''}>
        {own ? <Outlet /> : (
          <>
            <ScreenHead title={TITLES[pathname] || (pathname.startsWith('/admin') ? 'Admin' : 'SplitFare')} />
            <main className="screen"><Outlet /></main>
          </>
        )}
      </div>
      {showTabs && <BottomNav />}
    </MenuProvider>
  )
}
