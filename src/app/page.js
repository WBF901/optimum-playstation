'use client'

import { useEffect, useState } from 'react'
import { ambilTanggalLokal, parseWaktuMySQL, formatJamBersih } from '../lib/formatWaktu'

const BATAS_MAU_HABIS_DETIK = 10 * 60 // 10 menit sebelum selesai

async function fetchJsonDenganTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store'
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} pada ${url}`)
    }
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

export default function Home() {
  const [daftarMeja, setDaftarMeja] = useState([])
  const [daftarBooking, setDaftarBooking] = useState([])
  const [daftarSesi, setDaftarSesi] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorKoneksi, setErrorKoneksi] = useState('')

  // State untuk Filter
  const [filterTipe, setFilterTipe] = useState('publik')
  const [tanggalDipilih, setTanggalDipilih] = useState('')

  // State Modal Jadwal
  const [modalBooking, setModalBooking] = useState(false)

  // State Waktu Real-time & Update Terakhir
  const [waktuSekarang, setWaktuSekarang] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(null)

  const ambilSemuaData = async (isInitial = false) => {
    if (isInitial) setLoading(true)
    try {
      const [resMeja, resSesi, resBooking] = await Promise.all([
        fetchJsonDenganTimeout('/api/inventaris'),
        fetchJsonDenganTimeout('/api/sesi'),
        fetchJsonDenganTimeout('/api/booking')
      ])

      if (Array.isArray(resMeja)) setDaftarMeja(resMeja)
      if (Array.isArray(resSesi)) setDaftarSesi(resSesi)
      if (Array.isArray(resBooking)) setDaftarBooking(resBooking)

      setErrorKoneksi('')
      setLastUpdate(new Date())
    } catch (error) {
      console.error('Gagal mengambil data:', error)
      setErrorKoneksi(
        error?.name === 'AbortError'
          ? 'Koneksi ke server lambat / timeout. Pastikan HP satu Wi-Fi dengan komputer server.'
          : `Gagal terhubung ke server (${error?.message || 'Network Error'}).`
      )
    } finally {
      if (isInitial) setLoading(false)
    }
  }

  useEffect(() => {
    const sekarang = new Date()
    setTanggalDipilih(ambilTanggalLokal(sekarang))
    setWaktuSekarang(sekarang)
    setLastUpdate(sekarang)

    const tick = setInterval(() => {
      setWaktuSekarang(new Date())
    }, 1000)
    return () => clearInterval(tick)
  }, [])

  useEffect(() => {
    ambilSemuaData(true)

    const interval = setInterval(() => {
      ambilSemuaData(false)
    }, 5000)

    return () => clearInterval(interval)
  }, [])

  const mejaTampil = daftarMeja.filter(m => m.tipe === filterTipe)

  const bookingHariIni = daftarBooking.filter(b => {
    if (!b.waktu_mulai || !tanggalDipilih) return false
    return ambilTanggalLokal(b.waktu_mulai) === tanggalDipilih
  })

  const evaluasiKartuMeja = (meja, sesiMejaIni, jadwalMejaIni) => {
    let kodeStatus = 'kosong'
    let sisaDetik = null

    if (meja.status_khusus && meja.status_khusus !== 'Normal') {
      kodeStatus = 'khusus'
    } else if (sesiMejaIni) {
      const selesaiMs = parseWaktuMySQL(sesiMejaIni.waktu_selesai).getTime()
      const sekarangMs = waktuSekarang ? waktuSekarang.getTime() : Date.now()

      if (!Number.isNaN(selesaiMs)) {
        sisaDetik = Math.floor((selesaiMs - sekarangMs) / 1000)
      }

      if (sisaDetik !== null && sisaDetik > 0 && sisaDetik <= BATAS_MAU_HABIS_DETIK) {
        kodeStatus = 'mau_habis'
      } else {
        kodeStatus = 'terisi'
      }
    } else if (jadwalMejaIni.length > 0) {
      kodeStatus = 'dibooking'
    } else {
      kodeStatus = 'kosong'
    }

    if (kodeStatus === 'kosong') {
      return {
        kodeStatus,
        sisaDetik,
        text: 'KOSONG',
        color: 'text-emerald-400',
        dot: 'bg-emerald-400',
        bg: 'bg-emerald-500/10 border-emerald-500/40'
      }
    } else if (kodeStatus === 'mau_habis') {
      return {
        kodeStatus,
        sisaDetik,
        text: 'MAU HABIS',
        color: 'text-amber-300',
        dot: 'bg-amber-400 animate-pulse',
        bg: 'bg-amber-500/15 border-amber-400/50'
      }
    } else if (kodeStatus === 'terisi') {
      return {
        kodeStatus,
        sisaDetik,
        text: 'TERISI',
        color: 'text-rose-400',
        dot: 'bg-rose-400',
        bg: 'bg-rose-500/15 border-rose-500/50'
      }
    } else if (kodeStatus === 'dibooking') {
      return {
        kodeStatus,
        sisaDetik,
        text: 'DIBOOKING',
        color: 'text-sky-300',
        dot: 'bg-sky-400',
        bg: 'bg-sky-500/10 border-sky-500/40'
      }
    } else {
      const labelKhusus = String(meja.status_khusus || 'MAINTENANCE').toUpperCase()
      return {
        kodeStatus,
        sisaDetik,
        text: labelKhusus,
        color: 'text-zinc-300',
        dot: 'bg-zinc-400',
        bg: 'bg-zinc-800/70 border-zinc-700'
      }
    }
  }

  const formatMenitDetik = (totalDetik) => {
    if (totalDetik === null || Number.isNaN(totalDetik) || totalDetik <= 0) return '0m 0s'
    const menit = Math.floor(totalDetik / 60)
    const detik = totalDetik % 60
    return `${menit}m ${detik}s`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-yellow-500 font-medium tracking-widest animate-pulse">MEMUAT DATA...</p>
        <p className="text-xs text-zinc-500">Menghubungkan ke server OPTIMUM PLAYSTATION</p>
      </div>
    )
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-200 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto">

        {/* PESAN ERROR JIKA API GAGAL DARI HP */}
        {errorKoneksi && (
          <div className="bg-rose-500/10 border border-rose-500/40 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-rose-300">{errorKoneksi}</p>
            <button
              onClick={() => ambilSemuaData(true)}
              className="bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold px-4 py-2 rounded-lg whitespace-nowrap self-start sm:self-auto"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* ANNOUNCEMENT */}
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 mb-6 flex items-start gap-3">
          <div className="text-yellow-500 mt-0.5">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-yellow-500 mb-1">Informasi</h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Halaman ini memperbarui data secara otomatis setiap 5 detik. Terakhir diperbarui pada:{' '}
              <span className="font-mono font-bold text-white">
                {lastUpdate ? lastUpdate.toLocaleTimeString('id-ID', { hour12: false }) : '--:--:--'}
              </span>
            </p>
          </div>
        </div>

        {/* HEADER */}
        <header className="mb-8 text-center md:text-left">
          <h1 className="text-3xl md:text-4xl font-black text-yellow-500 tracking-tight mb-2">
            OPTIMUM PLAYSTATION
          </h1>
          <p className="text-zinc-400 text-sm">Cek ketersediaan meja & ruangan secara real-time.</p>
        </header>

        {/* CONTROL BAR */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 bg-zinc-900 p-4 rounded-xl border border-zinc-800">
          <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-800 w-full md:w-auto">
            <button
              onClick={() => setFilterTipe('publik')}
              className={`flex-1 md:flex-none px-4 md:px-6 py-2 rounded-md text-xs md:text-sm font-bold transition-all ${filterTipe === 'publik' ? 'bg-yellow-500 text-zinc-950 shadow-md' : 'text-zinc-400 hover:text-white'}`}
            >
              Reguler (Publik)
            </button>
            <button
              onClick={() => setFilterTipe('privat')}
              className={`flex-1 md:flex-none px-4 md:px-6 py-2 rounded-md text-xs md:text-sm font-bold transition-all ${filterTipe === 'privat' ? 'bg-yellow-500 text-zinc-950 shadow-md' : 'text-zinc-400 hover:text-white'}`}
            >
              VIP / VVIP (Privat)
            </button>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <input
              type="date"
              value={tanggalDipilih}
              onChange={(e) => setTanggalDipilih(e.target.value)}
              className="bg-zinc-950 border border-zinc-700 text-yellow-500 px-3 md:px-4 py-2 rounded-lg focus:outline-none focus:border-yellow-500 [color-scheme:dark] flex-grow md:flex-none text-sm"
            />
            <button
              onClick={() => setModalBooking(true)}
              className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-xs md:text-sm font-bold border border-zinc-700 transition-colors whitespace-nowrap"
            >
              Lihat Jadwal ({bookingHariIni.length})
            </button>
          </div>
        </div>

        {/* GRID ROOM CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {mejaTampil.map((meja) => {
            const sesiMejaIni = daftarSesi.find(s => Number(s.inventaris_id) === Number(meja.id))
            const jadwalMejaIni = bookingHariIni.filter(b => Number(b.inventaris_id) === Number(meja.id))
            const statusInfo = evaluasiKartuMeja(meja, sesiMejaIni, jadwalMejaIni)
            const jamSelesai = sesiMejaIni?.jam_selesai_str || (sesiMejaIni?.waktu_selesai ? formatJamBersih(sesiMejaIni.waktu_selesai) : '')

            return (
              <div
                key={meja.id}
                className={`border rounded-2xl p-5 transition-all duration-300 flex flex-col ${statusInfo.bg}`}
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-2xl font-black text-white">{meja.nama_meja}</h2>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 bg-zinc-950/60 px-2 py-0.5 rounded-full">
                      {meja.tipe}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 bg-zinc-950/60 px-2.5 py-1 rounded-full border border-zinc-800">
                    <span className={`w-2 h-2 rounded-full ${statusInfo.dot}`}></span>
                    <span className={`text-[10px] font-bold tracking-wider ${statusInfo.color}`}>
                      {statusInfo.text}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 flex-grow">
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-0.5">Sistem</p>
                    <p className="text-sm font-medium text-white">{meja.jenis_ps}</p>
                  </div>
                  {meja.fasilitas && (
                    <div>
                      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-0.5">Fasilitas</p>
                      <p className="text-sm text-zinc-300">{meja.fasilitas}</p>
                    </div>
                  )}
                </div>

                {sesiMejaIni && statusInfo.kodeStatus === 'mau_habis' && (
                  <div className="mt-4 pt-3 border-t border-white/10">
                    <p className="text-xs text-amber-200 font-mono">
                      Sisa: {formatMenitDetik(statusInfo.sisaDetik)} • Selesai {jamSelesai}
                    </p>
                  </div>
                )}

                {sesiMejaIni && statusInfo.kodeStatus === 'terisi' && (
                  <div className="mt-4 pt-3 border-t border-white/10">
                    <p className="text-xs text-rose-200 font-mono">Selesai: {jamSelesai}</p>
                  </div>
                )}

                {jadwalMejaIni.length > 0 && statusInfo.kodeStatus === 'dibooking' && (
                  <div className="mt-4 pt-3 border-t border-white/10">
                    <p className="text-xs text-sky-200 font-mono">
                      Book: {jadwalMejaIni[0].jam_mulai_str || formatJamBersih(jadwalMejaIni[0].waktu_mulai)} - {jadwalMejaIni[0].jam_selesai_str || formatJamBersih(jadwalMejaIni[0].waktu_selesai)}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {mejaTampil.length === 0 && (
          <div className="text-center py-20 text-zinc-500">
            Tidak ada ruangan untuk tipe ini.
          </div>
        )}
      </div>

      {/* MODAL JADWAL BOOKING */}
      {modalBooking && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="bg-zinc-950 px-6 py-4 flex justify-between items-center border-b border-zinc-800 sticky top-0 z-10">
              <div>
                <h2 className="text-lg font-bold text-white">Jadwal Booking</h2>
                <p className="text-xs text-zinc-400">Tanggal: {tanggalDipilih}</p>
              </div>
              <button onClick={() => setModalBooking(false)} className="text-zinc-500 hover:text-white text-2xl leading-none">&times;</button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar space-y-3">
              {bookingHariIni.length > 0 ? bookingHariIni.map((b) => {
                const meja = daftarMeja.find(m => Number(m.id) === Number(b.inventaris_id))
                return (
                  <div key={b.id} className="flex justify-between items-center bg-zinc-950 border border-zinc-800 p-4 rounded-xl">
                    <div>
                      <p className="font-bold text-yellow-500">{meja ? meja.nama_meja : 'Meja Dihapus'}</p>
                      <p className="text-sm text-zinc-300">{b.nama_pelanggan}</p>
                    </div>
                    <div className="text-sm font-mono text-zinc-400 bg-zinc-900 px-3 py-1.5 rounded-lg border border-zinc-800">
                      {b.jam_mulai_str || formatJamBersih(b.waktu_mulai)} - {b.jam_selesai_str || formatJamBersih(b.waktu_selesai)}
                    </div>
                  </div>
                )
              }) : (
                <div className="text-center py-10 text-zinc-500">
                  Tidak ada jadwal booking pada tanggal ini.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </main>
  )
}