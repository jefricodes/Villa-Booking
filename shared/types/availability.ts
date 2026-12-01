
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
    qoutedPricePerNight: number
  }

}
