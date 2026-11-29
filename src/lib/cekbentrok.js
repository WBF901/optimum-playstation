import { parseWaktuMySQL, formatJamBersih } from './formatWaktu'


export function cariBentrokJadwal({
  inventarisId,
  waktuMulai,
  waktuSelesai,
  daftarBooking = [],
  daftarSesi = [],
  excludeBookingId = null,
  excludeSesiId = null,
  namaMeja = ''
}) {
  if (!inventarisId || !waktuMulai || !waktuSelesai) {
    return { bentrok: false, pesan: '' }
  }

  const mulaiMs =
    waktuMulai instanceof Date
      ? waktuMulai.getTime()
      : parseWaktuMySQL(waktuMulai).getTime()

  const selesaiMs =
    waktuSelesai instanceof Date
      ? waktuSelesai.getTime()
      : parseWaktuMySQL(waktuSelesai).getTime()

  if (Number.isNaN(mulaiMs) || Number.isNaN(selesaiMs) || selesaiMs <= mulaiMs) {
    return { bentrok: false, pesan: '' }
  }

  const labelMeja = namaMeja ? `Meja ${namaMeja}` : `Meja #${inventarisId}`

  const bookingBentrok = daftarBooking.find((b) => {
    if (Number(b.inventaris_id) !== Number(inventarisId)) return false
    if (excludeBookingId && Number(b.id) === Number(excludeBookingId)) return false

    const bMulai = parseWaktuMySQL(b.waktu_mulai).getTime()
    const bSelesai = parseWaktuMySQL(b.waktu_selesai).getTime()
    if (Number.isNaN(bMulai) || Number.isNaN(bSelesai)) return false

    return mulaiMs < bSelesai && selesaiMs > bMulai
  })

  if (bookingBentrok) {
    const jamM = bookingBentrok.jam_mulai_str || formatJamBersih(bookingBentrok.waktu_mulai)
    const jamS = bookingBentrok.jam_selesai_str || formatJamBersih(bookingBentrok.waktu_selesai)
    return {
      bentrok: true,
      tipe: 'booking',
      data: bookingBentrok,
      pesan: `${labelMeja} bentrok dengan Booking (${bookingBentrok.nama_pelanggan}) pada jam ${jamM} - ${jamS}.`
    }
  }

  const sesiBentrok = daftarSesi.find((s) => {
    if (Number(s.inventaris_id) !== Number(inventarisId)) return false
    if (excludeSesiId && Number(s.id) === Number(excludeSesiId)) return false
    if (s.status_sesi === 'Selesai' || s.status_sesi === 'Dibatalkan') return false

    const sMulai = parseWaktuMySQL(s.waktu_mulai).getTime()
    const sSelesai = parseWaktuMySQL(s.waktu_selesai).getTime()
    if (Number.isNaN(sMulai) || Number.isNaN(sSelesai)) return false

    return mulaiMs < sSelesai && selesaiMs > sMulai
  })

  if (sesiBentrok) {
    const jamM = sesiBentrok.jam_mulai_str || formatJamBersih(sesiBentrok.waktu_mulai)
    const jamS = sesiBentrok.jam_selesai_str || formatJamBersih(sesiBentrok.waktu_selesai)
    return {
      bentrok: true,
      tipe: 'sesi',
      data: sesiBentrok,
      pesan: `${labelMeja} sedang dipakai Walk-in (${sesiBentrok.nama_pelanggan}) pada jam ${jamM} - ${jamS}.`
    }
  }

  return { bentrok: false, tipe: null, data: null, pesan: '' }
}