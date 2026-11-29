'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ambilTanggalLokal,
  parseWaktuMySQL,
  formatJamBersih,
  formatDatetimeMySQLLokal
} from '../../../lib/formatWaktu'
import { cariBentrokJadwal } from '../../../lib/cekbentrok'

export default function AdminDashboard() {
  const [daftarMeja, setDaftarMeja] = useState([])
  const [daftarSesi, setDaftarSesi] = useState([])
  const [daftarBooking, setDaftarBooking] = useState([])
  const [loading, setLoading] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const router = useRouter()

  // State UI
  const [mejaTerpilih, setMejaTerpilih] = useState(null)
  const [formAktif, setFormAktif] = useState(false)
  const [filterAktif, setFilterAktif] = useState('SEMUA')
  const [filterTipe, setFilterTipe] = useState('SEMUA')
  const [waktuSekarang, setWaktuSekarang] = useState(new Date())
  const [bookingIdDipakai, setBookingIdDipakai] = useState(null)

  // State Pilihan Awal (Reservasi / Walk-in)
  const [modalPilihan, setModalPilihan] = useState(false)

  // State Form Sewa
  const [namaPelanggan, setNamaPelanggan] = useState('')
  const [nomorHp, setNomorHp] = useState('')
  const [tglMulai, setTglMulai] = useState('')
  const [jamMulai, setJamMulai] = useState('')
  const [tglSelesai, setTglSelesai] = useState('')
  const [jamSelesai, setJamSelesai] = useState('')
  const [pesanError, setPesanError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // State Modal Extend & Set Status
  const [modalExtend, setModalExtend] = useState(false)
  const [modalStatus, setModalStatus] = useState(false)
  const [pilihanExtend, setPilihanExtend] = useState('1')
  const [customExtend, setCustomExtend] = useState('')
  const [statusBaru, setStatusBaru] = useState('Normal')
  const [captionStatus, setCaptionStatus] = useState('')

  useEffect(() => {
    const cekStatusLogin = async () => {
      const username = localStorage.getItem('admin_username')
      const loggedIn = localStorage.getItem('admin_logged_in') === 'true'

      if (!loggedIn || !username) {
        router.replace('/admin/login')
        return
      }

      try {
        const res = await fetch(`/api/admin-session?username=${encodeURIComponent(username)}`)
        const data = await res.json()

        if (!res.ok || !data.active) {
          localStorage.removeItem('admin_logged_in')
          localStorage.removeItem('admin_username')
          localStorage.removeItem('admin_fullname')
          localStorage.removeItem('admin_role')
          router.replace('/admin/login')
          return
        }

        setAuthorized(true)
      } catch {
        router.replace('/admin/login')
      }
    }

    cekStatusLogin()
  }, [router])

  useEffect(() => {
    const timer = setInterval(() => setWaktuSekarang(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const ambilData = async (isInitial = false) => {
    if (isInitial) setLoading(true)
    try {
      const [resMeja, resSesi, resBooking] = await Promise.all([
        fetch('/api/inventaris').then(res => res.json()),
        fetch('/api/sesi').then(res => res.json()),
        fetch('/api/booking').then(res => res.json())
      ])

      if (Array.isArray(resMeja)) {
        setDaftarMeja(resMeja)
        setMejaTerpilih(prev => prev ? (resMeja.find(m => m.id === prev.id) || prev) : null)
      }
      if (Array.isArray(resSesi)) setDaftarSesi(resSesi)
      if (Array.isArray(resBooking)) setDaftarBooking(resBooking)
    } catch (error) {
      console.error('Gagal mengambil data:', error)
    }
    if (isInitial) setLoading(false)
  }

  useEffect(() => {
    if (!authorized) return
    ambilData(true)
    const interval = setInterval(() => ambilData(false), 3000)
    return () => clearInterval(interval)
  }, [authorized])

  const formatSisaWaktu = (totalDetik) => {
    if (Number.isNaN(totalDetik)) return '-'
    if (totalDetik <= 0) return 'Waktu Habis'
    const jam = Math.floor(totalDetik / 3600)
    const menit = Math.floor((totalDetik % 3600) / 60)
    const detik = totalDetik % 60

    let hasil = 'Sisa: '
    if (jam > 0) hasil += `${jam}j `
    if (menit > 0 || jam > 0) hasil += `${menit}m `
    hasil += `${detik}s`
    return hasil
  }

  const hitungDurasiJam = (mulai, selesai) => {
    if (!mulai || !selesai) return '-'
    const start = parseWaktuMySQL(mulai).getTime()
    const end = parseWaktuMySQL(selesai).getTime()
    if (Number.isNaN(start) || Number.isNaN(end)) return '-'
    const selisihJam = (end - start) / (1000 * 60 * 60)
    return selisihJam.toFixed(2)
  }

  const getInfoSesi = (sesi) => {
    if (!sesi) return null

    const jamMulaiStr = sesi.jam_mulai_str || formatJamBersih(sesi.waktu_mulai)
    const jamSelesaiStr = sesi.jam_selesai_str || formatJamBersih(sesi.waktu_selesai)
    const durasiJam = hitungDurasiJam(sesi.waktu_mulai, sesi.waktu_selesai)

    const selesaiMs = parseWaktuMySQL(sesi.waktu_selesai).getTime()
    const sekarangMs = waktuSekarang.getTime()
    const sisaDetik = Math.floor((selesaiMs - sekarangMs) / 1000)

    const statusDariTabel = sesi.status_sesi
    const isHabis =
      statusDariTabel === 'Waktu Habis' ||
      (!Number.isNaN(sisaDetik) && sisaDetik <= 0)

    const labelWaktu = Number.isNaN(sisaDetik) && statusDariTabel !== 'Waktu Habis'
      ? '-'
      : isHabis
        ? 'Waktu Habis'
        : formatSisaWaktu(sisaDetik)

    let jamCheckIn = jamMulaiStr
    if (sesi.created_at) {
      const parsedCreated = parseWaktuMySQL(sesi.created_at)
      if (!Number.isNaN(parsedCreated.getTime())) {
        const hh = String(parsedCreated.getHours()).padStart(2, '0')
        const mm = String(parsedCreated.getMinutes()).padStart(2, '0')
        jamCheckIn = `${hh}:${mm}`
      }
    }

    return {
      nama: sesi.nama_pelanggan || 'Walk-in',
      jamMulai: jamMulaiStr,
      jamSelesai: jamSelesaiStr,
      durasiJam,
      jamCheckIn,
      operator: sesi.operator_checkin || 'Admin',
      sisaDetik,
      isHabis,
      labelWaktu
    }
  }

  const getMejaStatus = (meja) => {
    const sesi = daftarSesi.find(s => Number(s.inventaris_id) === Number(meja.id))
    const booking = daftarBooking.find(b => Number(b.inventaris_id) === Number(meja.id))

    if (sesi) {
      const infoSesi = getInfoSesi(sesi)
      if (infoSesi?.isHabis) {
        return {
          status: 'Over',
          color: 'bg-rose-500/10 border-rose-500/50 text-rose-400',
          sisa: 'Waktu Habis',
          sesi,
          pending: meja.status_pending
        }
      }
      return {
        status: 'Terisi',
        color: 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400',
        sisa: infoSesi?.labelWaktu || '-',
        sesi,
        pending: meja.status_pending
      }
    }

    if (booking) {
      const jamBook = booking.jam_mulai_str || formatJamBersih(booking.waktu_mulai)
      return {
        status: 'On Reserve',
        color: 'bg-amber-500/10 border-amber-500/50 text-amber-400',
        sisa: `Book: ${jamBook}`,
        booking,
        pending: meja.status_pending
      }
    }

    if (meja.status_khusus && meja.status_khusus !== 'Normal') {
      let color = 'bg-zinc-500/10 border-zinc-500/50 text-zinc-400'
      if (meja.status_khusus === 'Cleaning') color = 'bg-blue-500/10 border-blue-500/50 text-blue-400'
      if (meja.status_khusus === 'Maintenance') color = 'bg-amber-500/10 border-amber-500/50 text-amber-400'
      return { status: meja.status_khusus, catatan: meja.catatan_status || '', color, sisa: '' }
    }

    return { status: 'Tersedia', color: 'bg-zinc-800 border-zinc-700 text-zinc-300', sisa: '' }
  }

  const handleKlikMulaiSewa = (meja) => {
    if (!meja) return
    const statusInfo = getMejaStatus(meja)
    if (statusInfo.status === 'Cleaning' || statusInfo.status === 'Maintenance' || statusInfo.status === 'Kosong') {
      alert(`Meja ini sedang dalam status ${statusInfo.status}. Harap ubah status menjadi Normal terlebih dahulu.`)
      return
    }
    setMejaTerpilih(meja)
    setModalPilihan(true)
  }

  // Datang lebih awal: mulai sekarang dengan durasi asli booking
  // Datang tepat waktu / telat: waktu mulai & selesai tetap sesuai booking (sisa waktu berkurang)
  const terapkanTemplateReservasi = (booking) => {
    const jamM = booking.jam_mulai_str || formatJamBersih(booking.waktu_mulai)
    const jamS = booking.jam_selesai_str || formatJamBersih(booking.waktu_selesai)

    const tglMulaiAsli = ambilTanggalLokal(booking.waktu_mulai)
    const tglSelesaiAsli = ambilTanggalLokal(booking.waktu_selesai)

    const dateMulaiAsli = parseWaktuMySQL(`${tglMulaiAsli} ${jamM}:00`)
    const dateSelesaiAsli = parseWaktuMySQL(`${tglSelesaiAsli} ${jamS}:00`)
    const now = new Date()

    let mulaiBaru = dateMulaiAsli
    let selesaiBaru = dateSelesaiAsli

    if (
      !Number.isNaN(dateMulaiAsli.getTime()) &&
      !Number.isNaN(dateSelesaiAsli.getTime()) &&
      dateSelesaiAsli > dateMulaiAsli &&
      now < dateMulaiAsli
    ) {
      const durasiMs = dateSelesaiAsli.getTime() - dateMulaiAsli.getTime()
      mulaiBaru = now
      selesaiBaru = new Date(now.getTime() + durasiMs)
    }

    const formatJamMenit = (d) =>
      `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

    setBookingIdDipakai(booking.id)
    setNamaPelanggan(booking.nama_pelanggan || '')
    setNomorHp(booking.nomor_hp || '')
    setTglMulai(ambilTanggalLokal(mulaiBaru))
    setJamMulai(formatJamMenit(mulaiBaru))
    setTglSelesai(ambilTanggalLokal(selesaiBaru))
    setJamSelesai(formatJamMenit(selesaiBaru))
    setPesanError('')
  }

  const tutupFormSewa = () => {
    setFormAktif(false)
    setBookingIdDipakai(null)
    setPesanError('')
  }

  const handlePilihReservasi = () => {
    setModalPilihan(false)
    const bookingMeja = daftarBooking.find(b => Number(b.inventaris_id) === Number(mejaTerpilih.id))

    if (bookingMeja) {
      terapkanTemplateReservasi(bookingMeja)
    } else {
      setBookingIdDipakai(null)
      isiFormDenganWaktuSekarang()
    }
    setFormAktif(true)
  }

  const handlePilihWalkin = () => {
    setModalPilihan(false)
    setBookingIdDipakai(null)
    isiFormDenganWaktuSekarang()
    setFormAktif(true)
  }

  const isiFormDenganWaktuSekarang = () => {
    setNamaPelanggan('')
    setNomorHp('')
    const now = new Date()
    setTglMulai(ambilTanggalLokal(now))
    setTglSelesai(ambilTanggalLokal(now))

    const jamSekarangStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    setJamMulai(jamSekarangStr)

    const nanti = new Date(now.getTime() + 60 * 60000)
    const jamNantiStr = `${String(nanti.getHours()).padStart(2, '0')}:${String(nanti.getMinutes()).padStart(2, '0')}`
    setJamSelesai(jamNantiStr)
  }

  const handlePilihCepat = (valueString) => {
    if (valueString === '--' || !valueString) return
    if (!tglMulai || !jamMulai) {
      setPesanError('Isi Jam Mulai terlebih dahulu.')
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
    setPesanError('')
  }

  const handleSimpan = async (e) => {
    e.preventDefault()
    setPesanError('')
    setIsSubmitting(true)

    const detikSekarang = String(new Date().getSeconds()).padStart(2, '0')
    const dateMulai = parseWaktuMySQL(`${tglMulai} ${jamMulai}:${detikSekarang}`)
    const dateSelesai = parseWaktuMySQL(`${tglSelesai} ${jamSelesai}:${detikSekarang}`)

    if (Number.isNaN(dateMulai.getTime()) || Number.isNaN(dateSelesai.getTime())) {
      setPesanError('Format tanggal atau jam tidak valid.')
      setIsSubmitting(false)
      return
    }

    if (dateSelesai <= dateMulai) {
      setPesanError('Waktu selesai harus lebih lambat dari waktu mulai.')
      setIsSubmitting(false)
      return
    }

    const bookingCocok = bookingIdDipakai
      ? daftarBooking.find(b => Number(b.id) === Number(bookingIdDipakai))
      : null

    const idBookingDikecualikan = bookingCocok ? bookingCocok.id : null

    const hasilBentrok = cariBentrokJadwal({
      inventarisId: mejaTerpilih.id,
      waktuMulai: dateMulai,
      waktuSelesai: dateSelesai,
      daftarBooking,
      daftarSesi,
      excludeBookingId: idBookingDikecualikan,
      namaMeja: mejaTerpilih.nama_meja
    })

    if (hasilBentrok.bentrok) {
      setPesanError(hasilBentrok.pesan)
      setIsSubmitting(false)
      return
    }

    const waktuMulaiStr = formatDatetimeMySQLLokal(dateMulai)
    const waktuSelesaiStr = formatDatetimeMySQLLokal(dateSelesai)

    const payload = {
      inventaris_id: mejaTerpilih.id,
      nama_pelanggan: namaPelanggan || 'Walk-in',
      nomor_hp: nomorHp,
      waktu_mulai: waktuMulaiStr,
      waktu_selesai: waktuSelesaiStr,
      booking_id: idBookingDikecualikan
    }

    try {
      const res = await fetch('/api/sesi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan')

      setBookingIdDipakai(null)

      await fetch('/api/inventaris', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: mejaTerpilih.id,
          status_khusus: mejaTerpilih.status_khusus,
          catatan_status: mejaTerpilih.catatan_status,
          status_pending: 'Normal'
        })
      })

      setFormAktif(false)
      await ambilData(false)
    } catch (error) {
      setPesanError(error.message)
    }
    setIsSubmitting(false)
  }

  const handleAkhiriSesi = async (id) => {
    if (!window.confirm('Lakukan Check-Out untuk meja ini?')) return

    try {
      await fetch(`/api/sesi?id=${id}`, { method: 'DELETE' })

      if (mejaTerpilih && mejaTerpilih.status_pending && mejaTerpilih.status_pending !== 'Normal') {
        await fetch('/api/inventaris', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: mejaTerpilih.id,
            status_khusus: mejaTerpilih.status_pending,
            catatan_status: mejaTerpilih.catatan_status,
            status_pending: 'Normal'
          })
        })
      }

      setMejaTerpilih(null)
      ambilData(false)
    } catch (error) {
      alert('Gagal Checkout: ' + error.message)
    }
  }

  const handleExtendSubmit = async (e) => {
    e.preventDefault()
    if (!mejaTerpilih) return
    const statusInfo = getMejaStatus(mejaTerpilih)
    if (!['Terisi', 'Over'].includes(statusInfo.status) || !statusInfo.sesi) {
      return alert('Meja ini tidak sedang dalam sesi bermain aktif.')
    }

    const sesi = statusInfo.sesi
    const tambahanMenit = pilihanExtend === 'custom'
      ? parseInt(customExtend, 10)
      : parseFloat(pilihanExtend) * 60

    if (Number.isNaN(tambahanMenit) || tambahanMenit <= 0) {
      return alert('Masukkan jumlah menit yang valid.')
    }

    const dateSelesaiLama = parseWaktuMySQL(sesi.waktu_selesai)
    if (Number.isNaN(dateSelesaiLama.getTime())) {
      return alert('Waktu selesai sesi tidak valid.')
    }

    const dateSelesaiBaru = new Date(dateSelesaiLama.getTime() + tambahanMenit * 60000)
    const waktuSelesaiBaruStr = formatDatetimeMySQLLokal(dateSelesaiBaru)

    try {
      const res = await fetch(`/api/sesi?id=${sesi.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ waktu_selesai: waktuSelesaiBaruStr })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal memperpanjang sesi')

      setModalExtend(false)
      ambilData(false)
    } catch (error) {
      alert(error.message)
    }
  }

  const handleStatusSubmit = async (e) => {
    e.preventDefault()
    if (!mejaTerpilih) return

    const statusSaatIni = getMejaStatus(mejaTerpilih).status
    const isPlaying = statusSaatIni === 'Terisi' || statusSaatIni === 'Over'

    if (isPlaying) {
      const sekarang = new Date()
      const jadwalBerikutnya = daftarBooking.find(b =>
        Number(b.inventaris_id) === Number(mejaTerpilih.id) &&
        parseWaktuMySQL(b.waktu_mulai) > sekarang
      )

      if (jadwalBerikutnya && (statusBaru === 'Maintenance' || statusBaru === 'Cleaning')) {
        const jamBook = jadwalBerikutnya.jam_mulai_str || formatJamBersih(jadwalBerikutnya.waktu_mulai)
        alert(`Tidak bisa set status ${statusBaru}. Ada jadwal Booking (${jadwalBerikutnya.nama_pelanggan}) pada jam ${jamBook} yang akan bentrok.`)
        return
      }
    }

    const payload = {
      id: mejaTerpilih.id,
      status_khusus: isPlaying ? mejaTerpilih.status_khusus : statusBaru,
      catatan_status: isPlaying ? mejaTerpilih.catatan_status : captionStatus,
      status_pending: isPlaying ? statusBaru : 'Normal'
    }

    try {
      await fetch('/api/inventaris', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      setModalStatus(false)
      ambilData(false)
      if (isPlaying) alert(`Meja akan menjadi ${statusBaru} setelah pelanggan selesai bermain.`)
    } catch (error) {
      alert(error.message)
    }
  }

  const bukaModalStatus = () => {
    const statusInfo = getMejaStatus(mejaTerpilih)
    if (statusInfo.status === 'Terisi' || statusInfo.status === 'Over') {
      setStatusBaru(mejaTerpilih.status_pending || 'Normal')
    } else {
      setStatusBaru(mejaTerpilih.status_khusus || 'Normal')
    }
    setCaptionStatus(mejaTerpilih.catatan_status || '')
    setModalStatus(true)
  }

  const aksiActionBar = (aksi) => {
    if (!mejaTerpilih) return alert('Silakan pilih meja terlebih dahulu!')
    const status = getMejaStatus(mejaTerpilih)

    if (aksi === 'set_status') bukaModalStatus()
    else if (aksi === 'extend') {
      if (status.sesi) { setPilihanExtend('0.5'); setCustomExtend(''); setModalExtend(true) }
      else alert('Meja ini tidak sedang dalam sesi bermain aktif.')
    } else if (aksi === 'checkout') {
      if (status.sesi) handleAkhiriSesi(status.sesi.id)
      else alert('Meja ini kosong.')
    }
  }

  const handleLogout = async () => {
    const username = localStorage.getItem('admin_username')
    if (username) {
      try {
        await fetch('/api/admin-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, status_login: 'nonaktif' })
        })
      } catch {
        // tetap lanjut bersihkan sesi lokal
      }
    }

    localStorage.removeItem('admin_logged_in')
    localStorage.removeItem('admin_username')
    localStorage.removeItem('admin_fullname')
    localStorage.removeItem('admin_role')
    router.replace('/admin/login')
  }

  const opsiDurasi = [
    '--',
    'Set 0.5 jam', 'Set 1 jam', 'Set 1.5 jam', 'Set 2 jam', 'Set 2.5 jam',
    'Set 3 jam', 'Set 3.5 jam', 'Set 4 jam', 'Set 4.5 jam', 'Set 5 jam',
    'Set 5.5 jam', 'Set 6 jam', 'Set 6.5 jam', 'Set 7 jam', 'Set 7.5 jam',
    'Set 8 jam', 'Set 8.5 jam', 'Set 9 jam', 'Set 9.5 jam', 'Set 10 jam',
    'Set 10.5 jam', 'Set 11 jam', 'Set 11.5 jam', 'Set 12 jam',
    'Set 1 hari'
  ]

  const opsiDurasiExtend = [
    '0.5', '1', '1.5', '2', '2.5', '3', '3.5', '4', '4.5', '5',
    '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10',
    '10.5', '11', '11.5', '12'
  ]

  if (!authorized || loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-yellow-500 font-bold tracking-widest">
        MEMUAT DASHBOARD...
      </div>
    )
  }

  const totalTersedia = daftarMeja.filter(m => getMejaStatus(m).status === 'Tersedia').length
  const totalTerisi = daftarMeja.filter(m => getMejaStatus(m).status === 'Terisi' || getMejaStatus(m).status === 'Over').length
  const totalBooking = daftarMeja.filter(m => getMejaStatus(m).status === 'On Reserve').length

  const mejaTampil = daftarMeja.filter(meja => {
    const status = getMejaStatus(meja).status
    let cocokStatus = true
    if (filterAktif === 'TERSEDIA') cocokStatus = status === 'Tersedia'
    if (filterAktif === 'TERISI') cocokStatus = status === 'Terisi' || status === 'Over'
    if (filterAktif === 'ON RESERVE') cocokStatus = status === 'On Reserve'
    let cocokTipe = true
    if (filterTipe !== 'SEMUA') cocokTipe = meja.tipe === filterTipe
    return cocokStatus && cocokTipe
  })

  const sesiTerpilih = mejaTerpilih ? daftarSesi.find(s => Number(s.inventaris_id) === Number(mejaTerpilih.id)) : null
  const bookingTerpilih = mejaTerpilih ? daftarBooking.find(b => Number(b.inventaris_id) === Number(mejaTerpilih.id)) : null
  const statusTerpilih = mejaTerpilih ? getMejaStatus(mejaTerpilih) : null

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 font-sans flex flex-col h-screen overflow-x-auto min-w-[1024px]">
      <div className="bg-zinc-900 border-b border-zinc-800 px-4 py-2 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-black text-yellow-500 tracking-tight">OPTIMUM PLAYSTATION - ADMIN</h1>
          <span className="text-xs text-blue-400 font-mono font-bold bg-blue-500/10 px-2 py-1 rounded">
            {waktuSekarang.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} | {waktuSekarang.toLocaleTimeString('id-ID', { hour12: false })}
          </span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => ambilData(true)} className="text-[10px] font-bold bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1.5 rounded transition-colors flex items-center gap-1">
            REFRESH
          </button>
          <button onClick={() => router.push('/admin/reservasi')} className="text-[10px] font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-3 py-1.5 rounded transition-colors">Data Reservasi</button>
          <button
            onClick={handleLogout}
            className="text-[10px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 px-3 py-1.5 rounded transition-colors"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="bg-zinc-950 border-b border-zinc-800 px-2 pt-2 flex">
        {[
          { label: 'SEMUA', count: daftarMeja.length },
          { label: 'TERSEDIA', count: totalTersedia },
          { label: 'TERISI', count: totalTerisi },
          { label: 'ON RESERVE', count: totalBooking }
        ].map(tab => (
          <button key={tab.label} onClick={() => setFilterAktif(tab.label)} className={`flex-1 text-xs font-bold py-2 px-4 border-b-2 transition-colors ${filterAktif === tab.label ? 'border-yellow-500 text-yellow-500 bg-zinc-900' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}>
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      <div className="bg-zinc-950 border-b border-zinc-800 px-2 pb-2 flex gap-1 text-[10px]">
        <span className="text-zinc-500 font-bold py-1 px-2 uppercase tracking-wider">Tipe Area:</span>
        {['SEMUA', 'publik', 'privat'].map(tipe => (
          <button
            key={tipe}
            onClick={() => setFilterTipe(tipe)}
            className={`py-1 px-4 rounded-full border transition-colors ${filterTipe === tipe ? 'bg-yellow-500 text-zinc-950 border-yellow-500 font-bold' : 'bg-transparent text-zinc-400 border-zinc-700 hover:border-zinc-500'}`}
          >
            {tipe === 'SEMUA' ? 'Semua Area' : tipe === 'publik' ? 'Reguler (Publik)' : 'VIP / VVIP (Privat)'}
          </button>
        ))}
      </div>

      <div className="flex flex-row gap-4 p-4 flex-grow overflow-hidden">
        <div className="flex-grow overflow-y-auto pr-2 custom-scrollbar">
          <div className="grid grid-cols-4 xl:grid-cols-5 gap-3">
            {mejaTampil.map(meja => {
              const info = getMejaStatus(meja)
              const isSelected = mejaTerpilih?.id === meja.id
              return (
                <div key={meja.id} onClick={() => setMejaTerpilih(meja)} className={`border p-4 rounded-xl cursor-pointer transition-all duration-200 ${info.color} ${isSelected ? 'ring-2 ring-yellow-500 ring-offset-2 ring-offset-zinc-950' : 'hover:border-zinc-500'}`}>
                  <div className="flex justify-between items-start mb-2">
                    <div className="font-bold text-lg leading-none">{meja.nama_meja}</div>
                  </div>
                  <div className="text-[10px] uppercase tracking-wider opacity-60 mb-2">{meja.jenis_ps}</div>

                  {info.sesi && (
                    <div className="pt-2 border-t border-white/10 text-xs">
                      <p className="font-bold truncate">{info.sesi.nama_pelanggan}</p>
                      <p className="opacity-70 mt-1 font-mono">{info.sisa}</p>
                      {info.pending && info.pending !== 'Normal' && <p className="text-[10px] text-amber-300 mt-1 font-bold">⚠ Menunggu: {info.pending}</p>}
                    </div>
                  )}
                  {info.booking && (
                    <div className="pt-2 border-t border-white/10 text-xs">
                      <p className="font-bold truncate">{info.booking.nama_pelanggan}</p>
                      <p className="opacity-70 mt-1 font-mono">{info.sisa}</p>
                    </div>
                  )}
                  {info.catatan && <div className="pt-2 border-t border-white/10 text-xs"><p className="italic text-zinc-400 truncate">{info.catatan}</p></div>}
                </div>
              )
            })}
          </div>
        </div>

        <div className="w-80 bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col flex-shrink-0">
          {mejaTerpilih ? (
            <>
              <div className="mb-4 pb-4 border-b border-zinc-800">
                <h2 className="font-black text-2xl text-white">{mejaTerpilih.nama_meja}</h2>
                <p className="text-sm text-zinc-400">{mejaTerpilih.jenis_ps}</p>
              </div>

              <div className="flex-grow overflow-y-auto space-y-3 mb-4 pr-1">
                {sesiTerpilih ? (() => {
                  const infoSesi = getInfoSesi(sesiTerpilih)
                  return (
                    <div
                      className={`border p-4 rounded-lg transition-colors ${
                        infoSesi.isHabis
                          ? 'bg-rose-600/20 border-rose-500/60 text-rose-50'
                          : 'bg-emerald-600/20 border-emerald-500/50 text-emerald-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className="font-bold text-base">[Rental PS] {mejaTerpilih.nama_meja}</h3>
                        {infoSesi.isHabis && (
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-rose-500 text-white">
                            Overtime
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-white mb-3">{infoSesi.nama}</p>

                      <div className="space-y-1 text-xs mb-3">
                        <p className={`font-semibold ${infoSesi.isHabis ? 'text-rose-300' : 'text-emerald-300'}`}>
                          Sesi Bermain:
                        </p>
                        <p>{infoSesi.jamMulai} - {infoSesi.jamSelesai}</p>
                        <p className={`font-mono ${infoSesi.isHabis ? 'text-rose-200' : 'text-emerald-200'}`}>
                          ({infoSesi.durasiJam} Jam)
                        </p>
                      </div>

                      <div className="space-y-1 text-xs mb-3">
                        <p className={`font-semibold ${infoSesi.isHabis ? 'text-rose-300' : 'text-emerald-300'}`}>
                          Informasi Operator:
                        </p>
                        <p>Check-In: {infoSesi.jamCheckIn}</p>
                        <p>Oleh User: {infoSesi.operator}</p>
                      </div>

                      <div className={`pt-2 border-t ${infoSesi.isHabis ? 'border-rose-500/30' : 'border-emerald-500/30'}`}>
                        <p className={`font-bold text-lg ${infoSesi.isHabis ? 'text-rose-400' : 'text-amber-400'}`}>
                          {infoSesi.labelWaktu}
                        </p>
                      </div>
                    </div>
                  )
                })() : bookingTerpilih ? (
                  <div className="bg-amber-600/20 border border-amber-500/50 p-4 rounded-lg text-amber-50">
                    <h3 className="font-bold text-base mb-1">[Rental PS] {mejaTerpilih.nama_meja}</h3>
                    <p className="font-bold text-white mb-3">{bookingTerpilih.nama_pelanggan}</p>

                    <div className="space-y-1 text-xs mb-3">
                      <p className="font-semibold text-amber-300">Detail Reservasi:</p>
                      <p>{bookingTerpilih.jam_mulai_str || formatJamBersih(bookingTerpilih.waktu_mulai)} - {bookingTerpilih.jam_selesai_str || formatJamBersih(bookingTerpilih.waktu_selesai)}</p>
                      <p className="font-mono text-amber-200">({hitungDurasiJam(bookingTerpilih.waktu_mulai, bookingTerpilih.waktu_selesai)} Jam)</p>
                    </div>

                    <div className="space-y-1 text-xs mb-3">
                      <p className="font-semibold text-amber-300">Informasi Operator:</p>
                      <p>Oleh User: {bookingTerpilih.operator_booking || 'Admin'}</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-zinc-500 text-sm text-center py-8">{statusTerpilih?.catatan ? `Status: ${statusTerpilih.catatan}` : 'Meja Siap Digunakan'}</div>
                )}
              </div>

              <div className="mt-auto">
                {statusTerpilih?.status === 'Terisi' || statusTerpilih?.status === 'Over' ? (
                  <button onClick={() => handleAkhiriSesi(statusTerpilih.sesi.id)} className="w-full bg-rose-600 hover:bg-rose-500 text-white font-bold py-3 rounded-lg text-sm transition-colors">Sewa Selesai (Checkout)</button>
                ) : (
                  <button onClick={() => handleKlikMulaiSewa(mejaTerpilih)} className="w-full bg-yellow-500 hover:bg-yellow-400 text-zinc-950 font-bold py-3 rounded-lg text-sm transition-colors">Mulai Sewa</button>
                )}
              </div>
            </>
          ) : (
            <div className="text-zinc-500 text-sm text-center my-auto">Pilih meja untuk melihat detail</div>
          )}
        </div>
      </div>

      <div className="bg-zinc-900 border-t border-zinc-800 p-3 flex flex-wrap justify-center gap-2">
        <button onClick={() => handleKlikMulaiSewa(mejaTerpilih || daftarMeja[0])} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-6 py-2 rounded shadow transition-colors">Mulai Sewa</button>
        <button onClick={() => router.push('/admin/reservasi')} className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-6 py-2 rounded shadow transition-colors">Reservasi</button>
        <button onClick={() => aksiActionBar('extend')} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-6 py-2 rounded shadow transition-colors">Extend / Tambah Waktu</button>
        <button onClick={() => aksiActionBar('set_status')} className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold px-6 py-2 rounded shadow transition-colors">Set Status Meja</button>
        <button onClick={() => aksiActionBar('checkout')} className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-6 py-2 rounded shadow transition-colors">Sewa Selesai</button>
      </div>

      {modalPilihan && mejaTerpilih && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[70] p-4">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden text-center p-6">
            <h2 className="text-xl font-bold text-white mb-2">Mulai Sewa: {mejaTerpilih.nama_meja}</h2>
            <p className="text-sm text-zinc-400 mb-6">Apakah pelanggan ini memiliki reservasi (Booking) sebelumnya?</p>

            <div className="flex flex-col gap-3">
              <button onClick={handlePilihReservasi} className="w-full bg-yellow-500 hover:bg-yellow-400 text-zinc-950 font-bold py-3 rounded-lg transition-colors">
                Ya, Ambil Data Reservasi
              </button>
              <button onClick={handlePilihWalkin} className="w-full bg-zinc-700 hover:bg-zinc-600 text-white font-bold py-3 rounded-lg transition-colors">
                Tidak, Isi Manual (Walk-in)
              </button>
              <button onClick={() => setModalPilihan(false)} className="w-full text-zinc-500 hover:text-white text-xs mt-2">
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {formAktif && mejaTerpilih && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden my-8">
            <div className="bg-zinc-950 px-6 py-4 flex justify-between items-center border-b border-zinc-800">
              <h2 className="text-lg font-bold text-white">Form Sewa - Meja {mejaTerpilih.nama_meja}</h2>
              <button onClick={tutupFormSewa} className="text-zinc-500 hover:text-white text-xl leading-none">&times;</button>
            </div>

            <div className="bg-zinc-900/50 border-b border-zinc-800 p-4">
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Template Waktu dari Reservasi (Klik untuk terapkan)</h3>
              <p className="text-[11px] text-zinc-500 mb-3">Datang lebih awal: mulai sekarang dengan durasi sama. Datang telat: mulai sesuai booking (sisa waktu berkurang).</p>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto custom-scrollbar">
                {daftarBooking.length > 0 ? daftarBooking.map((booking) => {
                  const mejaBooking = daftarMeja.find(m => Number(m.id) === Number(booking.inventaris_id))
                  const jamM = booking.jam_mulai_str || formatJamBersih(booking.waktu_mulai)
                  const jamS = booking.jam_selesai_str || formatJamBersih(booking.waktu_selesai)
                  const aktif = Number(bookingIdDipakai) === Number(booking.id)
                  return (
                    <button
                      type="button"
                      key={booking.id}
                      onClick={() => terapkanTemplateReservasi(booking)}
                      className={`text-left text-xs px-3 py-2 rounded-lg border transition-colors ${
                        aktif
                          ? 'bg-yellow-500/20 border-yellow-500 text-yellow-200'
                          : 'bg-zinc-950 border-zinc-700 text-zinc-300 hover:border-yellow-500/60'
                      }`}
                    >
                      <span className="font-bold text-yellow-400">{mejaBooking ? mejaBooking.nama_meja : '-'}</span>{' '}
                      — {booking.nama_pelanggan}{' '}
                      <span className="font-mono text-[11px] text-zinc-400">({jamM} - {jamS})</span>
                    </button>
                  )
                }) : <span className="text-xs text-zinc-600 italic">Tidak ada antrean booking</span>}
              </div>
            </div>

            {pesanError && <div className="bg-rose-500/10 text-rose-400 text-sm p-3 border-b border-rose-500/20 text-center font-medium">{pesanError}</div>}

            <form onSubmit={handleSimpan} className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase tracking-wider">Nama Pelanggan</label>
                  <input type="text" required placeholder="Masukkan nama..." value={namaPelanggan} onChange={(e) => setNamaPelanggan(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-3 rounded-lg focus:outline-none focus:border-yellow-500 transition-colors" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase tracking-wider">Nomor HP (Opsional)</label>
                  <input type="tel" value={nomorHp} onChange={(e) => setNomorHp(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-3 rounded-lg focus:outline-none focus:border-yellow-500 transition-colors" placeholder="08xxxx" />
                </div>
              </div>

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
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Pilihan Cepat Durasi</label>
                <select onChange={(e) => handlePilihCepat(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-3 rounded-lg focus:outline-none focus:border-yellow-500" defaultValue="--">
                  {opsiDurasi.map((opsi, i) => <option key={i} value={opsi} disabled={opsi === '--'}>{opsi}</option>)}
                </select>
              </div>

              <div className="pt-4 border-t border-zinc-800 flex justify-end gap-3">
                <button type="button" onClick={tutupFormSewa} className="px-6 py-2.5 rounded-lg text-sm font-bold text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors">Batal</button>
                <button type="submit" disabled={isSubmitting} className="px-6 py-2.5 rounded-lg text-sm font-bold bg-yellow-500 hover:bg-yellow-400 text-zinc-950 transition-colors">
                  {isSubmitting ? 'Memproses...' : 'Mulai Sewa / Walk-in'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalExtend && mejaTerpilih && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-zinc-950 px-6 py-4 flex justify-between items-center border-b border-zinc-800">
              <h2 className="text-lg font-bold text-white">Tambah Waktu</h2>
              <button onClick={() => setModalExtend(false)} className="text-zinc-500 hover:text-white">&times;</button>
            </div>
            <form onSubmit={handleExtendSubmit} className="p-6 space-y-4">
              <p className="text-sm text-zinc-400">Meja: <strong className="text-white">{mejaTerpilih.nama_meja}</strong></p>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase">Pilih Durasi</label>
                <select value={pilihanExtend} onChange={(e) => setPilihanExtend(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-2.5 rounded-lg">
                  {opsiDurasiExtend.map((opsi, i) => (
                    <option key={i} value={opsi}>+ {opsi} Jam</option>
                  ))}
                  <option value="custom">Custom (Manual)</option>
                </select>
              </div>
              {pilihanExtend === 'custom' && (
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase">Masukkan Menit</label>
                  <input type="number" required placeholder="Contoh: 45" value={customExtend} onChange={(e) => setCustomExtend(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-2.5 rounded-lg" />
                </div>
              )}
              <div className="pt-4 border-t border-zinc-800 flex justify-end gap-3">
                <button type="button" onClick={() => setModalExtend(false)} className="px-4 py-2 text-sm text-zinc-400 hover:text-white">Batal</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded">Simpan Waktu</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalStatus && mejaTerpilih && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-zinc-950 px-6 py-4 flex justify-between items-center border-b border-zinc-800">
              <h2 className="text-lg font-bold text-white">Ubah Status Meja</h2>
              <button onClick={() => setModalStatus(false)} className="text-zinc-500 hover:text-white">&times;</button>
            </div>
            <form onSubmit={handleStatusSubmit} className="p-6 space-y-4">
              <p className="text-sm text-zinc-400">Meja: <strong className="text-white">{mejaTerpilih.nama_meja}</strong></p>
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase">Status</label>
                <select value={statusBaru} onChange={(e) => { setStatusBaru(e.target.value); if (e.target.value === 'Normal') setCaptionStatus('') }} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-2.5 rounded-lg">
                  <option value="Normal">Normal (Bisa Dipakai)</option>
                  <option value="Kosong">Kosong (Bersih)</option>
                  <option value="Cleaning">Cleaning</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>
              {(statusBaru === 'Cleaning' || statusBaru === 'Maintenance' || statusBaru === 'Kosong') && (
                <div>
                  <label className="block text-xs font-bold text-zinc-400 mb-2 uppercase">Catatan (Opsional)</label>
                  <input type="text" placeholder="Contoh: Kabel HDMI rusak" value={captionStatus} onChange={(e) => setCaptionStatus(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-2.5 rounded-lg" />
                </div>
              )}
              {statusTerpilih?.sesi && (
                <p className="text-xs text-amber-400 font-bold bg-amber-500/10 p-2 rounded">Catatan: Status ini akan diterapkan setelah pelanggan melakukan Checkout.</p>
              )}
              <div className="pt-4 border-t border-zinc-800 flex justify-end gap-3">
                <button type="button" onClick={() => setModalStatus(false)} className="px-4 py-2 text-sm text-zinc-400 hover:text-white">Batal</button>
                <button type="submit" className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded">Simpan Status</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}