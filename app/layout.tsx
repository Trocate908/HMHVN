import type { Metadata, Viewport } from 'next'
import { Fraunces, Instrument_Sans } from 'next/font/google'
import './globals.css'
import { VisitTracker } from '../components/visit-tracker'

const sans = Instrument_Sans({ subsets: ['latin'], variable: '--font-body' })
const serif = Fraunces({ subsets: ['latin'], variable: '--font-heading' })
export const metadata: Metadata = { title: 'Shop | Home Haven ZA', description: 'Explore furniture from Home Haven ZA in Pretoria.' }
export const viewport: Viewport = { themeColor: '#0e2a1c' }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-ZA" className={`${sans.variable} ${serif.variable}`}><body>{children}<VisitTracker /></body></html>
}
