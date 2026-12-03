import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { VEHICLE_TYPES } from '@/lib/services.config'

const supabaseAdminUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

function getAdminClient() {
  if (!supabaseAdminUrl || !supabaseServiceRoleKey) {
    throw new Error('Supabase admin credentials not configured')
  }
  return createClient(supabaseAdminUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false },
  })
}

export async function GET() {
  try {
    const admin = getAdminClient()

    const { data: addOns, error } = await admin
      .from('add_ons')
      .select('*')
      .order('id', { ascending: true })

    if (error) throw error

    // Per-size prices (falls back to the single price if none are saved yet)
    const { data: sizePrices, error: sizeError } = await admin.from('add_on_prices').select('*')
    if (sizeError) console.warn('add_on_prices not available:', sizeError.message)

    const withPrices = (addOns || []).map((addon) => ({
      ...addon,
      prices: VEHICLE_TYPES.reduce((acc, vehicleType) => {
        const row = (sizePrices || []).find(
          (p) => p.add_on_id === addon.id && p.vehicle_type === vehicleType
        )
        acc[vehicleType] = Number(row?.price ?? addon.price ?? 0)
        return acc
      }, {} as Record<string, number>),
    }))

    return NextResponse.json(withPrices)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch add-ons'
    console.error('Add-ons GET error:', error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

interface UpdateAddOnPayload {
  id: string
  active?: boolean
  price?: number
  prices?: Record<string, number>
}

export async function PUT(request: Request) {
  try {
    const payload = (await request.json()) as UpdateAddOnPayload
    const { id, active, price, prices } = payload

    if (!id) {
      return NextResponse.json(
        { error: 'Add-on ID is required' },
        { status: 400 }
      )
    }

    const admin = getAdminClient()

    const updateData: Record<string, unknown> = {}
    if (active !== undefined) updateData.active = active
    if (price !== undefined) updateData.price = price
    // The single price stays equal to the smallest size ("starting at")
    if (prices && prices[VEHICLE_TYPES[0]] !== undefined) updateData.price = prices[VEHICLE_TYPES[0]]

    if (Object.keys(updateData).length > 0) {
      const { error } = await admin
        .from('add_ons')
        .update(updateData)
        .eq('id', id)

      if (error) throw error
    }

    if (prices) {
      const rows = VEHICLE_TYPES.filter((vt) => prices[vt] !== undefined).map((vehicleType) => ({
        add_on_id: id,
        vehicle_type: vehicleType,
        price: Number(prices[vehicleType]) || 0,
      }))
      if (rows.length > 0) {
        const { error: priceError } = await admin
          .from('add_on_prices')
          .upsert(rows, { onConflict: 'add_on_id,vehicle_type' })
        if (priceError) throw priceError
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update add-on'
    console.error('Add-ons PUT error:', error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
