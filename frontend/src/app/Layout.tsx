// The frame around every page. People with several pages get a menu at the side. A cashier has only
// the checkout, so there is no menu to get in the way.

import { useEffect, useState } from 'react'
import {
  BarChart3,
  Boxes,
  House,
  Menu,
  ScanBarcode,
  ShoppingCart,
  Tag,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { IS_DEMO } from '@/config'
import { navFor, ROLE_LABEL } from '@/domain/permissions'
import { CartProvider } from '@/features/checkout/CartContext'
import { SignOutButton } from './SignOutButton'
import { useUser } from './session'

const MENU_ICONS: Record<string, LucideIcon> = {
  '/today': House,
  '/checkout': ScanBarcode,
  '/products': Tag,
  '/inventory': Boxes,
  '/purchases': ShoppingCart,
  '/suppliers': Truck,
  '/reports': BarChart3,
  '/users': Users,
}

export function Layout() {
  const user = useUser()
  const { pathname } = useLocation()
  const hasMenu = navFor(user.role).length > 1

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <CartProvider>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-sheet focus:p-3"
      >
        Skip to content
      </a>
      <div className={hasMenu ? 'lg:grid lg:grid-cols-[14rem_1fr]' : ''}>
        {hasMenu && <SideMenu />}
        <TopBar hasMenu={hasMenu} />
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[84rem] px-4 py-6 focus:outline-none lg:px-8"
        >
          <Outlet />
        </main>
      </div>
    </CartProvider>
  )
}

/** Large screens: the menu stays in view on the left. */
function SideMenu() {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-e border-rail bg-side px-3 py-4 lg:flex">
      <div className="mb-5 flex items-center justify-between px-3">
        <Wordmark />
        {IS_DEMO && <DemoMark />}
      </div>
      <nav aria-label="Main">
        <MenuLinks />
      </nav>
      <div className="mt-auto space-y-3 border-t border-rail px-3 pt-4">
        <WhoIsSignedIn />
        <SignOutButton />
      </div>
    </aside>
  )
}

/** Small screens, and the checkout-only view of a cashier. */
function TopBar({ hasMenu }: { hasMenu: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <header className={`border-b border-rail bg-side px-4 ${hasMenu ? 'lg:hidden' : 'lg:px-8'}`}>
      <div className="flex min-h-14 items-center gap-4">
        <Wordmark />
        {IS_DEMO && <DemoMark />}
        <div className="ms-auto flex items-center gap-4">
          <div className="text-end max-sm:hidden">
            <WhoIsSignedIn />
          </div>
          {!hasMenu && <SignOutButton />}
          {hasMenu && (
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls="small-menu"
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-rail bg-sheet px-3 font-medium"
            >
              <Menu aria-hidden size={18} />
              Menu
            </button>
          )}
        </div>
      </div>
      {isOpen && (
        <nav id="small-menu" aria-label="Main" className="pb-3">
          <MenuLinks onChoose={() => setIsOpen(false)} />
          <div className="mt-3 border-t border-rail pt-3">
            <SignOutButton />
          </div>
        </nav>
      )}
    </header>
  )
}

function MenuLinks({ onChoose }: { onChoose?: () => void }) {
  const user = useUser()
  return (
    <ul className="space-y-1">
      {navFor(user.role).map((item) => {
        const Icon = MENU_ICONS[item.path]!
        return (
          <li key={item.path}>
            <NavLink
              to={item.path}
              onClick={onChoose}
              className={({ isActive }) =>
                `flex min-h-10 items-center gap-3 rounded-md border px-3 font-medium ${
                  isActive
                    ? 'border-rail bg-sheet text-berry'
                    : 'border-transparent text-ink-soft hover:bg-sheet/60 hover:text-ink'
                }`
              }
            >
              <Icon aria-hidden size={18} />
              {item.label}
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}

function Wordmark() {
  return <span className="text-lg font-bold tracking-tight">AYBOS</span>
}

/** Demo figures must never be mistaken for the store's real ones. */
function DemoMark() {
  return (
    <span className="whitespace-nowrap rounded border border-rail bg-sheet px-1.5 text-sm">
      Demo data
    </span>
  )
}

function WhoIsSignedIn() {
  const user = useUser()
  return (
    <p className="text-sm leading-snug">
      <span className="block font-medium">{user.fullName}</span>
      <span className="text-ink-soft">{ROLE_LABEL[user.role]}</span>
    </p>
  )
}
