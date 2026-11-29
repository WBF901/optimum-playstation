import { NextResponse } from 'next/server';
import { db } from '../../../lib/db';

export async function GET() {
  try {
    const [rows] = await db.query('SELECT * FROM inventaris ORDER BY id ASC');
    return NextResponse.json(rows);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Tambahkan fungsi POST untuk mengubah status (Set Status)
export async function PUT(request) {
  try {
    const body = await request.json();
    const { id, status_khusus, catatan_status, status_pending } = body;
    await db.query(
      'UPDATE inventaris SET status_khusus = ?, catatan_status = ?, status_pending = ? WHERE id = ?',
      [status_khusus, catatan_status, status_pending, id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}