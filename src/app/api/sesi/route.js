import { NextResponse } from 'next/server';
import { db } from '../../../lib/db';
import { formatDatetimeMySQLLokal } from '../../../lib/formatWaktu';

function getWaktuSekarangLokal() {
  return formatDatetimeMySQLLokal(new Date());
}

export async function GET() {
  try {
    const sekarangStr = getWaktuSekarangLokal();

    await db.query(
      `UPDATE sesi_aktif
       SET status_sesi = 'Waktu Habis'
       WHERE waktu_selesai <= ?
         AND (status_sesi IS NULL OR status_sesi != 'Waktu Habis')`,
      [sekarangStr]
    );

    const [rows] = await db.query(
      `SELECT *,
        COALESCE(status_sesi, IF(waktu_selesai <= ?, 'Waktu Habis', 'Aktif')) AS status_sesi,
        DATE_FORMAT(waktu_mulai, '%H:%i') AS jam_mulai_str,
        DATE_FORMAT(waktu_selesai, '%H:%i') AS jam_selesai_str
       FROM sesi_aktif`,
      [sekarangStr]
    );

    return NextResponse.json(rows);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const connection = await db.getConnection();
  try {
    const body = await request.json();
    const { inventaris_id, nama_pelanggan, waktu_mulai, waktu_selesai, booking_id } = body;

    if (!inventaris_id || !waktu_mulai || !waktu_selesai) {
      connection.release();
      return NextResponse.json(
        { error: 'Data sesi tidak lengkap.' },
        { status: 400 }
      );
    }

    await connection.beginTransaction();

    if (booking_id) {
      await connection.query('DELETE FROM booking WHERE id = ?', [booking_id]);
    }

    const sekarangStr = getWaktuSekarangLokal();
    const statusAwal = waktu_selesai <= sekarangStr ? 'Waktu Habis' : 'Aktif';

    const [result] = await connection.query(
      'INSERT INTO sesi_aktif (inventaris_id, nama_pelanggan, waktu_mulai, waktu_selesai, status_sesi) VALUES (?, ?, ?, ?, ?)',
      [inventaris_id, nama_pelanggan || 'Walk-in', waktu_mulai, waktu_selesai, statusAwal]
    );

    await connection.commit();
    connection.release();

    return NextResponse.json({ success: true, id: result.insertId, status_sesi: statusAwal });
  } catch (error) {
    await connection.rollback();
    connection.release();
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const body = await request.json();
    const { waktu_selesai } = body;

    if (!id || !waktu_selesai) {
      return NextResponse.json(
        { error: 'Parameter id dan waktu_selesai wajib diisi.' },
        { status: 400 }
      );
    }

    const [sesiRows] = await db.query(
      'SELECT id, inventaris_id, waktu_mulai FROM sesi_aktif WHERE id = ?',
      [id]
    );
    if (!sesiRows.length) {
      return NextResponse.json(
        { error: 'Sesi aktif tidak ditemukan.' },
        { status: 404 }
      );
    }

    const sesi = sesiRows[0];

    const [bentrok] = await db.query(
      `SELECT id, nama_pelanggan,
        DATE_FORMAT(waktu_mulai, '%H:%i') AS jam_mulai,
        DATE_FORMAT(waktu_selesai, '%H:%i') AS jam_selesai
       FROM booking
       WHERE inventaris_id = ?
         AND (? < waktu_selesai AND ? > waktu_mulai)
       LIMIT 1`,
      [sesi.inventaris_id, sesi.waktu_mulai, waktu_selesai]
    );

    if (bentrok.length > 0) {
      const b = bentrok[0];
      return NextResponse.json(
        {
          error: `Perpanjangan bentrok dengan Booking (${b.nama_pelanggan}) jam ${b.jam_mulai} - ${b.jam_selesai}.`
        },
        { status: 409 }
      );
    }

    const sekarangStr = getWaktuSekarangLokal();
    const statusBaru = waktu_selesai <= sekarangStr ? 'Waktu Habis' : 'Aktif';

    await db.query(
      'UPDATE sesi_aktif SET waktu_selesai = ?, status_sesi = ? WHERE id = ?',
      [waktu_selesai, statusBaru, id]
    );

    return NextResponse.json({ success: true, status_sesi: statusBaru });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { error: 'Parameter id wajib diisi.' },
        { status: 400 }
      );
    }

    await db.query('DELETE FROM sesi_aktif WHERE id = ?', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}