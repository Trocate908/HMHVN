'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '../../lib/supabase/server'
import sharp from 'sharp'
import { randomUUID } from 'node:crypto'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

async function adminClient() {
 const client = await createClient(); const { data: { user } } = await client.auth.getUser()
 if (!user) throw new Error('Not authenticated')
 const { data: admin } = await client.rpc('is_store_admin')
 if (!admin) throw new Error('Not authorized')
 return client
}
export async function signIn(form: FormData) {
 const client = await createClient(); const email = String(form.get('email') || '').trim(); const password = String(form.get('password') || '')
 const { error } = await client.auth.signInWithPassword({ email, password })
 if (error) redirect('/admin?error=signin')
 redirect('/admin')
}
export async function signOut() { const client = await createClient(); await client.auth.signOut(); redirect('/admin') }

async function verifyOwnerPassword(client: Awaited<ReturnType<typeof createClient>>, password: string) {
 const { data: { user } } = await client.auth.getUser()
 if (!user?.email || !password || password.length > 1024) return false
 const verifier = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
 const { data, error } = await verifier.auth.signInWithPassword({ email: user.email, password })
 return !error && data.user?.id === user.id
}

function settingsRedirect(status: string): never { redirect(`/admin?tab=settings&settings=${status}#owner-settings`) }

export async function changeOwnerPassword(form: FormData) {
 const client = await adminClient()
 const password = String(form.get('new_password') || '')
 const confirm = String(form.get('confirm_password') || '')
 if (password.length < 12 || password.length > 72 || password !== confirm || !await verifyOwnerPassword(client, String(form.get('current_password') || ''))) settingsRedirect('password-invalid')
 const { error } = await client.auth.updateUser({ password })
 if (error) settingsRedirect('password-error')
 settingsRedirect('password-updated')
}

export async function inviteOwner(form: FormData) {
 const client = await adminClient()
 const email = String(form.get('email') || '').trim().toLowerCase()
 if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !await verifyOwnerPassword(client, String(form.get('current_password') || ''))) settingsRedirect('invite-invalid')
 const url = process.env.NEXT_PUBLIC_SUPABASE_URL
 const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
 const redirectTo = 'https://hmhvn.vercel.app/admin/setup'
 if (!url || !secret) settingsRedirect('invite-error')
 const privileged = createSupabaseClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
 const { data, error } = await privileged.auth.admin.inviteUserByEmail(email, { redirectTo })
 if (error || !data.user) settingsRedirect('invite-error')
 const { error: grantError } = await privileged.from('store_admins').upsert({ user_id: data.user.id })
 if (grantError) settingsRedirect('invite-grant-error')
 settingsRedirect('invite-sent')
}
export async function saveProduct(form: FormData) {
 const client = await adminClient()
 const id = String(form.get('id') || ''); const name = String(form.get('name') || '').trim(); const description = String(form.get('description') || '').trim(); const category = String(form.get('category') || '').trim(); const priceRaw = String(form.get('price') || '').trim(); const variantName = String(form.get('variant_name') || 'Standard').trim(); let image = String(form.get('image_url') || '').trim(); const published = form.get('published') === 'on'
 if (!name || name.length > 160 || description.length > 3000 || category.length > 100 || (image && !/^https:\/\//i.test(image))) throw new Error('Please check product details. Images must use HTTPS.')
 if (!id && (!/^\d{1,7}(\.\d{1,2})?$/.test(priceRaw) || Number(priceRaw) <= 0 || !variantName || variantName.length > 160)) throw new Error('Please add a valid starting price and option name.')
 const file = form.get('photo')
 if (file instanceof File && file.size) {
   if (file.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Use a JPEG, PNG or WebP image under 5 MB.')
   const input = Buffer.from(await file.arrayBuffer()); const imageProcessor = sharp(input, { limitInputPixels: 40000000 }); const info = await imageProcessor.metadata()
   if (!info.format || !['jpeg','png','webp'].includes(info.format)) throw new Error('Invalid image file.')
   const safeImage = await imageProcessor.rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()
   const path = `${randomUUID()}.webp`; const { error } = await client.storage.from('store-product-images').upload(path, safeImage, { contentType: 'image/webp' })
   if (error) throw new Error('Could not upload product image.')
   image = client.storage.from('store-product-images').getPublicUrl(path).data.publicUrl
 }
 let productId = id
 if (id) { const { error } = await client.from('store_products').update({ name, description, category, image_url: image || null, published, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw new Error('Could not save product') }
 else {
   const { data, error } = await client.from('store_products').insert({ name, description, category, image_url: image || null, published }).select('id').single()
   if (error || !data) throw new Error('Could not create product')
   productId = data.id
   const { error: variantError } = await client.from('store_variants').insert({ product_id: productId, name: variantName, price_cents: Math.round(Number(priceRaw) * 100), stock: null, available: true })
   if (variantError) { await client.from('store_products').delete().eq('id', productId); throw new Error('Could not add the starting option.') }
 }
 revalidatePath('/shop'); revalidatePath('/admin'); redirect(`/admin?tab=products#product-${productId}`)
}
export async function saveVariant(form: FormData) {
 const client = await adminClient(); const id = String(form.get('id') || ''); const product_id = String(form.get('product_id') || ''); const name = String(form.get('name') || '').trim(); const price = String(form.get('price') || ''); const stockRaw = String(form.get('stock') || '').trim();
 if (!name || name.length > 160 || !/^\d{1,7}(\.\d{1,2})?$/.test(price) || Number(price) <= 0 || (stockRaw && !/^\d{1,6}$/.test(stockRaw))) throw new Error('Please check variant details')
 const row = { product_id, name, price_cents: Math.round(Number(price) * 100), stock: stockRaw ? Number(stockRaw) : null, available: form.get('available') === 'on' }
 const { error } = id ? await client.from('store_variants').update(row).eq('id', id).eq('product_id', product_id) : await client.from('store_variants').insert(row)
 if (error) throw new Error('Could not save option')
 revalidatePath('/shop'); revalidatePath('/admin'); redirect(`/admin?tab=products#product-${product_id}`)
}
export async function updateOrder(form: FormData) {
 const client = await adminClient(); const { error } = await client.rpc('update_store_order', { p_order: String(form.get('id')), p_status: String(form.get('order_status')), p_payment: String(form.get('payment_status')) })
 if (error) throw new Error('Could not update order. Cancelled orders cannot be reopened.')
 revalidatePath('/admin'); redirect('/admin?tab=orders')
}
