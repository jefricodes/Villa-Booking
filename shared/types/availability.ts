
export interface AvailabilityCheckResponse {

  success: boolean

  available: boolean

  message: string

  villa: {
    id: number
    name: string
    capacity: number
    timezone: string
  }

  stay: {
    checkIn: string
    checkOut: string
    nights: number
  }

  price: {
    perNight: number
    totalPrice: number
    // ✅ PERBAIKAN BUG: ejaan disamakan dengan response server
    // ('quotedPricePerNight'). Sebelumnya 'qoutedPricePerNight' (typo)
    // yang membuat type tidak cocok dengan data runtime, sehingga
    // consumer membaca undefined.
    quotedPricePerNight: number
  }

}
