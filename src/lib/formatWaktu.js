export function formatJamBersih(waktu) {
  if (!waktu) return '-'

  if (waktu instanceof Date && !Number.isNaN(waktu.getTime())) {
    const hh = String(waktu.getHours()).padStart(2, '0')
    const mm = String(waktu.getMinutes()).padStart(2, '0')
    return `${hh}:${mm}`
  }

  if (typeof waktu === 'string') {
    const match = waktu.match(/(\d{2}):(\d{2})/)
    if (match) return `${match[1]}:${match[2]}`
  }

  return '-'
}

export function ambilTanggalLokal(waktu) {
  if (!waktu) return '-'

  if (waktu instanceof Date && !Number.isNaN(waktu.getTime())) {
    const yyyy = waktu.getFullYear()
    const mm = String(waktu.getMonth() + 1).padStart(2, '0')
    const dd = String(waktu.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  }

  if (typeof waktu === 'string') {
    if (waktu.length >= 10) {
      return waktu.slice(0, 10)
    }
  }

  return '-'
}

export function parseWaktuMySQL(str) {
  if (!str) return new Date(NaN)
  if (str instanceof Date) return new Date(str.getTime())
  if (typeof str !== 'string') return new Date(NaN)

  const parts = str.trim().replace('T', ' ').split(/[- :]/)
  if (parts.length < 3) return new Date(NaN)

  return new Date(
    parseInt(parts[0], 10),
    parseInt(parts[1], 10) - 1,
    parseInt(parts[2], 10),
    parseInt(parts[3] || 0, 10),
    parseInt(parts[4] || 0, 10),
    parseInt(parts[5] || 0, 10)
  )
}

export function formatDatetimeMySQLLokal(dateObj) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return ''
  const yyyy = dateObj.getFullYear()
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0')
  const dd = String(dateObj.getDate()).padStart(2, '0')
  const hh = String(dateObj.getHours()).padStart(2, '0')
  const mi = String(dateObj.getMinutes()).padStart(2, '0')
  const ss = String(dateObj.getSeconds()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`
}