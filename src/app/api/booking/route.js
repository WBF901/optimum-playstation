import { NextResponse } from 'next/server';
import { db } from '../../../lib/db';

export async function GET() {
  try {
    const [rows] = await db.query(`
      SELECT *, 
        DATE_FORMAT(waktu_mulai, '%H:%i') AS jam_mulai_str,
        DATE_FORMAT(waktu_selesai, '%H:%i') AS jam_selesai_str
      FROM booking
    `);
    return NextResponse.json(rows);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}


export async function POST(request) {
  try {
    const body = await request.json();
    const { inventaris_id, nama_pelanggan, nomor_hp, waktu_mulai, waktu_selesai } = body;

    const [result] = await db.query(
      'INSERT INTO booking (inventaris_id, nama_pelanggan, nomor_hp, waktu_mulai, waktu_selesai) VALUES (?, ?, ?, ?, ?)',
      [inventaris_id, nama_pelanggan, nomor_hp, waktu_mulai, waktu_selesai]
    );
    return NextResponse.json({ success: true, id: result.insertId });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const body = await request.json();
    const { inventaris_id, nama_pelanggan, nomor_hp, waktu_mulai, waktu_selesai } = body;

    const [result] = await db.query(
      'UPDATE booking SET inventaris_id=?, nama_pelanggan=?, nomor_hp=?, waktu_mulai=?, waktu_selesai=? WHERE id=?',
      [inventaris_id, nama_pelanggan, nomor_hp, waktu_mulai, waktu_selesai, id]
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    await db.query('DELETE FROM booking WHERE id = ?', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}