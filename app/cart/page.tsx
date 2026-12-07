import { BottomNav } from '../../components/bottom-nav'
import { Cart } from '../../components/cart'

export const metadata = { title: 'Cart & orders | Home Haven ZA' }

export default function CartPage() {
  return (
    <main className="wrap page with-tabbar">
      <p className="eyebrow">YOUR SELECTION</p>
      <h1>Cart &amp; orders</h1>
      <p>Review what you&apos;ve chosen and follow every order from request to delivery.</p>
      <Cart />
      <BottomNav />
    </main>
  )
}
