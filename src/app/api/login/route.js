import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '../../../lib/db'

export async function POST(request) {
  try {
    const body = await request.json()
    const username = String(body?.username || '').trim()
    const password = String(body?.password || '')

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Username dan password wajib diisi.' },
        { status: 400 }
      )
    }

    const [rows] = await db.query(
      'SELECT * FROM admin_users WHERE username = ? LIMIT 1',
      [username]
    )

    if (!rows.length) {
      return NextResponse.json(
        { error: 'Username atau password salah.' },
        { status: 401 }
      )
    }

    const user = rows[0]

    if (Number(user.is_active) !== 1) {
      return NextResponse.json(
        { error: 'Akun admin tidak aktif.' },
        { status: 403 }
      )
    }

    const storedPassword = String(user.password || '')
    const isMatch = storedPassword.startsWith('$2')
      ? await bcrypt.compare(password, storedPassword)
      : password === storedPassword

    if (!isMatch) {
      return NextResponse.json(
        { error: 'Username atau password salah.' },
        { status: 401 }
      )
    }


    await db.query(
      "UPDATE admin_users SET status_login = 'aktif' WHERE id = ?",
      [user.id]
    );

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role
      }
    })
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || 'Terjadi kesalahan pada server login.' },
      { status: 500 }
    )
  }
}