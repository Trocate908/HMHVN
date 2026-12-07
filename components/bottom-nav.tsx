'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Home, Receipt, ShoppingBag, User } from 'lucide-react'
import { readCart } from '../lib/store'

const tabs = [
  { href: '/', label: 'Explore', icon: Home, match: (path: string) => path === '/' },
  { href: '/shop', label: 'Shop', icon: ShoppingBag, match: (path: string) => path.startsWith('/shop') },
  { href: '/cart', label: 'Cart/Order', icon: Receipt, match: (path: string) => path.startsWith('/cart') || path.startsWith('/checkout') },
  { href: '/profile', label: 'Profile', icon: User, match: (path: string) => path.startsWith('/profile') },
]

export function BottomNav() {
  const pathname = usePathname() || '/'
  const [count, setCount] = useState(0)

  useEffect(() => {
    const update = () => setCount(readCart().reduce((total, item) => total + item.quantity, 0))
    update()
    window.addEventListener('cart-changed', update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener('cart-changed', update)
      window.removeEventListener('storage', update)
    }
  }, [])

  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {tabs.map(tab => {
        const Icon = tab.icon
        const active = tab.match(pathname)
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? 'page' : undefined}>
            <Icon size={21} strokeWidth={1.7} aria-hidden="true" />
            <span>{tab.label}</span>
            {tab.href === '/cart' && count > 0 && (
              <span className="nav-badge" aria-label={`${count} items in cart`}>{count > 99 ? '99+' : count}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
