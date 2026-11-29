'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  formatJamBersih,
  ambilTanggalLokal,
  parseWaktuMySQL,
  formatDatetimeMySQLLokal
} from '../../../lib/formatWaktu'
import { cariBentrokJadwal } from '../../../lib/cekbentrok'

export default function AdminReservasi() {
  const [daftarBooking, setDaftarBooking] = useState([])
  const [daftarMeja, setDaftarMeja] = useState([])
  const [daftarSesi, setDaftarSesi] = useState([])
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  const [modalAktif, setModalAktif] = useState(false)
  const [editId, setEditId] = useState(null)

  const [namaPelanggan, setNamaPelanggan] = useState('')
  const [nomorHp, setNomorHp] = useState('')
  const [mejaId, setMejaId] = useState('')
  const [tglMulai, setTglMulai] = useState('')
  const [jamMulai, setJamMulai] = useState('')
  const [tglSelesai, setTglSelesai] = useState('')
  const [jamSelesai, setJamSelesai] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [alertData, setAlertData] = useState({ tampil: false, judul: '', pesan: '', tipe: 'error' })

  const tampilkanAlert = (pesan, tipe = 'error', judul = 'Error') => {
    setAlertData({ tampil: true, judul, pesan, tipe })
  }

  useEffect(() => {
  const isLoggedIn = localStorage.getItem('admin_logged_in') === 'true'
  if (!isLoggedIn) {
    router.replace('/admin/login')
  }
}, [router])

  useEffect(() => {
    ambilData()
  }, [])

  const ambilData = async () => {
    setLoading(true)
    try {
      const [resMeja, resBooking, resSesi] = await Promise.all([
        fetch('/api/inventaris').then(res => res.json()),
        fetch('/api/booking').then(res => res.json()),
        fetch('/api/sesi').then(res => res.json())
      ])

      if (Array.isArray(resMeja)) setDaftarMeja(resMeja)
      if (Array.isArray(resBooking)) setDaftarBooking(resBooking)
      if (Array.isArray(resSesi)) setDaftarSesi(resSesi)
    } catch (error) {
      console.error('Gagal mengambil data:', error)
    }
    setLoading(false)
  }

  const handlePilihCepat = (valueString) => {
    if (valueString === '--' || !valueString) return
    if (!tglMulai || !jamMulai) {
      tampilkanAlert('Isi Jam Mulai terlebih dahulu.', 'error', 'Data Belum Lengkap')
      return
    }

    const angka = parseFloat(valueString.replace(/[^0-9.]/g, ''))
    if (isNaN(angka)) return

    const tambahanMenit = valueString.includes('hari') ? (angka * 24 * 60) : (angka * 60)
    const [jamStr, menitStr] = jamMulai.split(':')
    let jam = parseInt(jamStr, 10)
    let menit = parseInt(menitStr, 10)

    menit += tambahanMenit
    if (menit >= 60) {
      jam += Math.floor(menit / 60)
      menit = menit % 60
    }

    let hariTambahan = 0
    if (jam >= 24) {
      hariTambahan = Math.floor(jam / 24)
      jam = jam % 24
    }

    setJamSelesai(`${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}`)

    const dateMulai = parseWaktuMySQL(`${tglMulai} 12:00:00`)
    if (hariTambahan > 0) {
      dateMulai.setDate(dateMulai.getDate() + hariTambahan)
    }
    setTglSelesai(ambilTanggalLokal(dateMulai))
  }

  const cekKetersediaanMeja = (idMeja) => {
    const meja = daftarMeja.find(m => Number(m.id) === Number(idMeja))
    if (meja && meja.status_khusus && !['Normal', 'Kosong'].includes(meja.status_khusus)) {
      return {
        tersedia: false,
        pesan: `Meja ${meja.nama_meja} sedang dalam status ${meja.status_khusus}.`
      }
    }

    if (!tglMulai || !jamMulai || !tglSelesai || !jamSelesai) {
      return { tersedia: true, pesan: '' }
    }

    const hasilBentrok = cariBentrokJadwal({
      inventarisId: idMeja,
      waktuMulai: parseWaktuMySQL(`${tglMulai} ${jamMulai}:00`),
      waktuSelesai: parseWaktuMySQL(`${tglSelesai} ${jamSelesai}:00`),
      daftarBooking,
      daftarSesi,
      excludeBookingId: editId,
      namaMeja: meja?.nama_meja || ''
    })

    if (hasilBentrok.bentrok) {
      return { tersedia: false, pesan: hasilBentrok.pesan }
    }

    return { tersedia: true, pesan: '' }
  }

  useEffect(() => {
    if (!mejaId) return
    const hasil = cekKetersediaanMeja(Number(mejaId))
    if (!hasil.tersedia) {
      setMejaId('')
    }
  }, [tglMulai, jamMulai, tglSelesai, jamSelesai, mejaId, daftarBooking, daftarSesi, daftarMeja, editId])

  const handleBukaTambah = () => {
    setEditId(null)
    setNamaPelanggan('')
    setNomorHp('')
    setMejaId('')

    const now = new Date()
    const tglLokal = ambilTanggalLokal(now)
    setTglMulai(tglLokal)
    setTglSelesai(tglLokal)

    const jamSekarang = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const nanti = new Date(now.getTime() + 60 * 60000)
    const jamNanti = `${String(nanti.getHours()).padStart(2, '0')}:${String(nanti.getMinutes()).padStart(2, '0')}`

    setJamMulai(jamSekarang)
    setJamSelesai(jamNanti)
    setModalAktif(true)
  }

  const handleBukaEdit = (booking) => {
    setEditId(booking.id)
    setNamaPelanggan(booking.nama_pelanggan)
    setNomorHp(booking.nomor_hp || '')
    setMejaId(booking.inventaris_id)

    setTglMulai(ambilTanggalLokal(booking.waktu_mulai))
    setJamMulai(booking.jam_mulai_str || formatJamBersih(booking.waktu_mulai))

    setTglSelesai(ambilTanggalLokal(booking.waktu_selesai))
    setJamSelesai(booking.jam_selesai_str || formatJamBersih(booking.waktu_selesai))

    setModalAktif(true)
  }

  const handleSimpan = async (e) => {
    e.preventDefault()

    if (!mejaId) {
      tampilkanAlert('Silakan pilih meja atau ruangan terlebih dahulu.', 'error', 'Data Belum Lengkap')
      return
    }

    setIsSubmitting(true)

    const detikSekarang = String(new Date().getSeconds()).padStart(2, '0')
    const dateMulai = parseWaktuMySQL(`${tglMulai} ${jamMulai}:${detikSekarang}`)
    const dateSelesai = parseWaktuMySQL(`${tglSelesai} ${jamSelesai}:${detikSekarang}`)

    if (Number.isNaN(dateMulai.getTime()) || Number.isNaN(dateSelesai.getTime())) {
      tampilkanAlert('Format tanggal atau jam tidak valid.', 'error', 'Validasi Waktu')
      setIsSubmitting(false)
      return
    }

    if (dateSelesai <= dateMulai) {
      tampilkanAlert('Waktu selesai tidak boleh lebih awal atau sama dengan waktu mulai.', 'error', 'Validasi Waktu')
      setIsSubmitting(false)
      return
    }

    const cek = cekKetersediaanMeja(Number(mejaId))
    if (!cek.tersedia) {
      tampilkanAlert(cek.pesan, 'error', 'Jadwal Bentrok')
      setIsSubmitting(false)
      return
    }

    const dataPayload = {
      inventaris_id: Number(mejaId),
      nama_pelanggan: namaPelanggan,
      nomor_hp: nomorHp,
      waktu_mulai: formatDatetimeMySQLLokal(dateMulai),
      waktu_selesai: formatDatetimeMySQLLokal(dateSelesai)
    }

    try {
      const res = editId
        ? await fetch(`/api/booking?id=${editId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataPayload)
          })
        : await fetch('/api/booking', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataPayload)
          })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan')

      setModalAktif(false)
      ambilData()
    } catch (error) {
      tampilkanAlert(error.message, 'error', 'Gagal Menyimpan')
    }
    setIsSubmitting(false)
  }

  const handleHapus = async (id) => {
    if (!window.confirm('Yakin ingin membatalkan reservasi ini?')) return

    try {
      const res = await fetch(`/api/booking?id=${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Gagal menghapus')
      ambilData()
    } catch (error) {
      tampilkanAlert('Gagal menghapus: ' + error.message, 'error', 'Error Database')
    }
  }

  if (loading) {
    return <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-yellow-500 font-bold tracking-widest">MEMUAT RESERVASI...</div>
  }

  const mejaTersedia = daftarMeja.filter(m => cekKetersediaanMeja(m.id).tersedia)

  const opsiDurasi = [
    '--',
    'Set 0.5 jam', 'Set 1 jam', 'Set 1.5 jam', 'Set 2 jam', 'Set 2.5 jam',
    'Set 3 jam', 'Set 3.5 jam', 'Set 4 jam', 'Set 4.5 jam', 'Set 5 jam',
    'Set 5.5 jam', 'Set 6 jam', 'Set 6.5 jam', 'Set 7 jam', 'Set 7.5 jam',
    'Set 8 jam', 'Set 8.5 jam', 'Set 9 jam', 'Set 9.5 jam', 'Set 10 jam',
    'Set 10.5 jam', 'Set 11 jam', 'Set 11.5 jam', 'Set 12 jam',
    'Set 1 hari'
  ]

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 font-sans p-4 overflow-x-auto min-w-[1024px]">
      <div className="max-w-[1200px] mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-black text-yellow-500 tracking-tight">MANAJEMEN RESERVASI</h1>
            <p className="text-sm text-zinc-400 mt-1">Kelola data booking pelanggan (Waktu 24 Jam)</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => router.push('/admin/dashboard')} className="text-xs font-bold bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 px-4 py-2 rounded-lg transition-colors">
              Kembali ke Dashboard
            </button>
            <button onClick={handleBukaTambah} className="text-xs font-bold bg-yellow-500 hover:bg-yellow-400 text-zinc-950 px-4 py-2 rounded-lg transition-colors">
              + Tambah Reservasi
            </button>
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-950 text-zinc-400 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-medium">No</th>
                  <th className="px-4 py-3 font-medium">Tamu</th>
                  <th className="px-4 py-3 font-medium">No. HP</th>
                  <th className="px-4 py-3 font-medium">Meja</th>
                  <th className="px-4 py-3 font-medium">Mulai</th>
                  <th className="px-4 py-3 font-medium">Selesai</th>
                  <th className="px-4 py-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {daftarBooking.length > 0 ? daftarBooking.map((booking, index) => {
                  const meja = daftarMeja.find(m => Number(m.id) === Number(booking.inventaris_id))
                  return (
                    <tr key={booking.id} className="hover:bg-zinc-800/50 transition-colors">
                      <td className="px-4 py-3 text-zinc-500">{index + 1}</td>
                      <td className="px-4 py-3 font-bold text-white">{booking.nama_pelanggan}</td>
                      <td className="px-4 py-3 text-zinc-400">{booking.nomor_hp || '-'}</td>
                      <td className="px-4 py-3 font-bold text-yellow-500">{meja ? meja.nama_meja : 'Dihapus'}</td>
                      <td className="px-4 py-3">
                        <div className="text-zinc-300">{ambilTanggalLokal(booking.waktu_mulai)}</div>
                        <div className="text-xs text-zinc-500 font-mono">{booking.jam_mulai_str || formatJamBersih(booking.waktu_mulai)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-zinc-300">{ambilTanggalLokal(booking.waktu_selesai)}</div>
                        <div className="text-xs text-zinc-500 font-mono">{booking.jam_selesai_str || formatJamBersih(booking.waktu_selesai)}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => handleBukaEdit(booking)} className="text-xs font-bold text-blue-400 hover:text-blue-300 px-2 py-1">Edit</button>
                        <button onClick={() => handleHapus(booking.id)} className="text-xs font-bold text-rose-400 hover:text-rose-300 px-2 py-1">Batal</button>
                      </td>
                    </tr>
                  )
                }) : (
                  <tr>
                    <td colSpan="7" className="px-4 py-8 text-center text-zinc-500 italic">Belum ada data reservasi.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalAktif && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-40 p-4 overflow-y-auto">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-2xl rounded-2xl shadow-2xl my-8">
            <div className="bg-zinc-950 px-6 py-4 flex justify-between items-center border-b border-zinc-800 rounded-t-2xl">
              <h2 className="text-lg font-bold text-white">{editId ? 'Edit Reservasi' : 'Tambah Reservasi Baru'}</h2>
              <button onClick={() => setModalAktif(false)} className="text-zinc-500 hover:text-white text-xl leading-none">&times;</button>
            </div>

            <form onSubmit={handleSimpan} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase tracking-wider">Waktu Mulai</label>
                  <div className="flex gap-2">
                    <input type="date" required value={tglMulai} onChange={e => setTglMulai(e.target.value)} className="w-1/2 bg-zinc-950 border border-zinc-700 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-yellow-500 [color-scheme:dark] text-sm" />
                    <input type="time" lang="en-GB" required value={jamMulai} onChange={e => setJamMulai(e.target.value)} className="w-1/2 bg-zinc-950 border border-zinc-700 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-yellow-500 [color-scheme:dark] text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase tracking-wider">Waktu Selesai</label>
                  <div className="flex gap-2">
                    <input type="date" required value={tglSelesai} onChange={e => setTglSelesai(e.target.value)} className="w-1/2 bg-zinc-950 border border-zinc-700 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-yellow-500 [color-scheme:dark] text-sm" />
                    <input type="time" lang="en-GB" required value={jamSelesai} onChange={e => setJamSelesai(e.target.value)} className="w-1/2 bg-zinc-950 border border-zinc-700 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-yellow-500 [color-scheme:dark] text-sm" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase tracking-wider">Pilihan Cepat Durasi</label>
                <select onChange={(e) => handlePilihCepat(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-2.5 rounded-lg focus:outline-none focus:border-yellow-500" defaultValue="--">
                  {opsiDurasi.map((opsi, i) => <option key={i} value={opsi} disabled={opsi === '--'}>{opsi}</option>)}
                </select>
                <p className="text-[10px] text-zinc-500 mt-2">Pilih durasi untuk mengisi otomatis waktu selesai.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase tracking-wider">Pilih Meja / Ruangan</label>
                <select required value={mejaId} onChange={(e) => setMejaId(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-2.5 rounded-lg focus:outline-none focus:border-yellow-500">
                  <option value="" disabled>-- Pilih Meja --</option>
                  {mejaTersedia.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.nama_meja} ({m.jenis_ps})
                    </option>
                  ))}
                </select>

                {mejaTersedia.length === 0 && (
                  <p className="text-rose-400 text-xs mt-2 font-bold animate-pulse">
                    * Semua meja sudah terisi di jam tersebut.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase tracking-wider">Nama Pelanggan</label>
                  <input type="text" required value={namaPelanggan} onChange={(e) => setNamaPelanggan(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-2.5 rounded-lg focus:outline-none focus:border-yellow-500" placeholder="Masukkan nama..." />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase tracking-wider">Nomor HP (Opsional)</label>
                  <input type="tel" value={nomorHp} onChange={(e) => setNomorHp(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-2.5 rounded-lg focus:outline-none focus:border-yellow-500" placeholder="08xxxx" />
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-800 flex justify-end gap-3">
                <button type="button" onClick={() => setModalAktif(false)} className="px-5 py-2 rounded-lg text-sm font-bold text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors">Batal</button>
                <button type="submit" disabled={isSubmitting} className="px-5 py-2 rounded-lg text-sm font-bold bg-yellow-500 hover:bg-yellow-400 text-zinc-950 transition-colors disabled:opacity-50">
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Reservasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {alertData.tampil && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4">
          <div className="bg-zinc-900 border border-zinc-700 w-full max-w-sm rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-zinc-950 px-4 py-3 flex justify-between items-center border-b border-zinc-800">
              <h3 className="text-sm font-bold text-white">{alertData.judul}</h3>
              <button onClick={() => setAlertData({ ...alertData, tampil: false })} className="text-zinc-500 hover:text-white text-lg leading-none">&times;</button>
            </div>

            <div className="p-6 flex gap-4 items-start">
              <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${alertData.tipe === 'error' ? 'bg-rose-500/20 text-rose-500' : 'bg-blue-500/20 text-blue-500'}`}>
                {alertData.tipe === 'error' ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                )}
              </div>
              <div>
                <p className="text-sm text-zinc-300 leading-relaxed">{alertData.pesan}</p>
              </div>
            </div>

            <div className="bg-zinc-950/50 px-4 py-3 flex justify-end border-t border-zinc-800">
              <button
                onClick={() => setAlertData({ ...alertData, tampil: false })}
                className="bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold px-6 py-2 rounded border border-zinc-600 transition-colors focus:ring-2 focus:ring-yellow-500 focus:outline-none"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}