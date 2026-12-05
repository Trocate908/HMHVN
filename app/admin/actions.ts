'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '../../lib/supabase/server'
import sharp from 'sharp'
import { randomUUID } from 'node:crypto'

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
export async function saveProduct(form: FormData) {
 const client = await adminClient()
 const id = String(form.get('id') || ''); const name = String(form.get('name') || '').trim(); const description = String(form.get('description') || '').trim(); const category = String(form.get('category') || '').trim(); let image = String(form.get('image_url') || '').trim(); const published = form.get('published') === 'on'
 if (!name || name.length > 160 || description.length > 3000 || category.length > 100 || (image && !/^https:\/\//i.test(image))) throw new Error('Please check product details. Images must use HTTPS.')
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
 else { const { data, error } = await client.from('store_products').insert({ name, description, category, image_url: image || null, published: false }).select('id').single(); if (error) throw new Error('Could not create product'); productId = data.id }
 revalidatePath('/shop'); revalidatePath('/admin'); redirect(`/admin#product-${productId}`)
}
export async function saveVariant(form: FormData) {
 const client = await adminClient(); const id = String(form.get('id') || ''); const product_id = String(form.get('product_id') || ''); const name = String(form.get('name') || '').trim(); const price = String(form.get('price') || ''); const stockRaw = String(form.get('stock') || '').trim();
 if (!name || name.length > 160 || !/^\d{1,7}(\.\d{1,2})?$/.test(price) || Number(price) <= 0 || (stockRaw && !/^\d{1,6}$/.test(stockRaw))) throw new Error('Please check variant details')
 const row = { product_id, name, price_cents: Math.round(Number(price) * 100), stock: stockRaw ? Number(stockRaw) : null, available: form.get('available') === 'on' }
 const { error } = id ? await client.from('store_variants').update(row).eq('id', id).eq('product_id', product_id) : await client.from('store_variants').insert(row)
 if (error) throw new Error('Could not save option')
 revalidatePath('/shop'); revalidatePath('/admin'); redirect(`/admin#product-${product_id}`)
}
export async function updateOrder(form: FormData) {
 const client = await adminClient(); const { error } = await client.rpc('update_store_order', { p_order: String(form.get('id')), p_status: String(form.get('order_status')), p_payment: String(form.get('payment_status')) })
 if (error) throw new Error('Could not update order. Cancelled orders cannot be reopened.')
 revalidatePath('/admin')
}
