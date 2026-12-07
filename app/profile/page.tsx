import { BottomNav } from '../../components/bottom-nav'
import { Account } from '../../components/account'

export const metadata = { title: 'Your account | Home Haven ZA' }

export default function ProfilePage() {
  return (
    <main className="wrap page account-page with-tabbar">
      <Account />
      <BottomNav />
    </main>
  )
}
