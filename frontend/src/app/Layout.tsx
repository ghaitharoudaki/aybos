// The frame around every page: the menu for the user's role, and who is signed in.

import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { IS_DEMO } from '@/config'
import { navFor, ROLE_LABEL } from '@/domain/permissions'
import { CartProvider } from '@/features/checkout/CartContext'
import { SignOutButton } from './SignOutButton'
import { useUser } from './session'

export function Layout() {
  const user = useUser()
  const location = useLocation()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <CartProvider>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-sheet focus:p-3"
        >
          Skip to content
        </a>
        <header className="on-berry bg-berry text-white print:hidden">
          <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-6 px-4 lg:px-6 xl:flex-nowrap">
            <span className="py-3 text-xl font-extrabold">AYBOS</span>
            <button
              type="button"
              aria-expanded={isMenuOpen}
              aria-controls="main-menu"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="min-h-10 rounded border border-white/60 px-3 font-semibold xl:hidden"
            >
              Menu
            </button>
            <nav
              id="main-menu"
              aria-label="Main"
              className={`${isMenuOpen ? 'order-last w-full pb-3' : 'hidden'} xl:order-none xl:block xl:w-auto xl:self-end xl:pb-0`}
            >
              <ul className="flex flex-col gap-x-0.5 xl:flex-row">
                {navFor(user.role).map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      onClick={() => setIsMenuOpen(false)}
                      className={({ isActive }) =>
                        `block whitespace-nowrap rounded-t px-3 py-2 font-semibold max-xl:rounded ${
                          isActive ? 'bg-floor text-ink' : 'hover:bg-berry-deep'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="ms-auto flex items-center gap-4">
              {IS_DEMO && (
                <span className="rounded-sm bg-white px-2 text-sm font-bold text-berry max-sm:hidden">
                  Demo data
                </span>
              )}
              <p className="text-end text-sm leading-tight max-sm:hidden">
                <span className="block font-semibold">{user.fullName}</span>
                {ROLE_LABEL[user.role]}
              </p>
              <SignOutButton />
            </div>
          </div>
        </header>
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 focus:outline-none lg:px-6"
        >
          <Outlet />
        </main>
      </div>
    </CartProvider>
  )
}
