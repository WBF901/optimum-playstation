import { NextResponse } from 'next/server'
import { db } from '../../../lib/db'

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const username = String(searchParams.get('username') || '').trim()

    if (!username) {
      return NextResponse.json({ active: false, error: 'Username kosong' }, { status: 400 })
    }

    const [rows] = await db.query(
      'SELECT id, username, full_name, role, is_active, status_login FROM admin_users WHERE username = ? LIMIT 1',
      [username]
    )

    if (!rows.length) {
      return NextResponse.json({ active: false, error: 'User tidak ditemukan' }, { status: 404 })
    }

    const user = rows[0]
    const isActive = Number(user.is_active) === 1 && user.status_login === 'aktif'

    return NextResponse.json({
      active: isActive,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        status_login: user.status_login
      }
    })
  } catch (error) {
    return NextResponse.json({ active: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const body = await request.json()
    const username = String(body?.username || '').trim()
    const statusLogin = body?.status_login === 'aktif' ? 'aktif' : 'nonaktif'

    if (!username) {
      return NextResponse.json({ error: 'Username wajib diisi' }, { status: 400 })
    }

    await db.query(
      'UPDATE admin_users SET status_login = ? WHERE username = ?',
      [statusLogin, username]
    )

    return NextResponse.json({ success: true, status_login: statusLogin })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}