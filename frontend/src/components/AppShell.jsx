import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { MenuProvider, ScreenHead } from './Screen'

const TITLES = {
  '/post': 'Offer or request a ride', '/rides': 'My trips', '/payments': 'Payments', '/vehicles': 'Vehicles',
  '/notifications': 'Notifications', '/profile': 'Profile', '/admin': 'Admin overview', '/admin/users': 'Users',
  '/admin/vehicles': 'Vehicle checks', '/admin/rides': 'All rides', '/admin/payments': 'All payments', '/admin/broadcast': 'Broadcast',
}
// These screens draw their own header
const OWN_HEADER = [/^\/dashboard$/, /^\/find$/, /^\/commute$/, /^\/rides\/.+/, /^\/u\/.+/]

export default function AppShell() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const own = OWN_HEADER.some(rx => rx.test(pathname))

  return (
    <MenuProvider>
      {own ? <Outlet /> : (
        <>
          <ScreenHead title={TITLES[pathname] || (pathname.startsWith('/admin') ? 'Admin' : 'SplitFare')} />
          <main className="screen"><Outlet /></main>
        </>
      )}
    </MenuProvider>
  )
}
