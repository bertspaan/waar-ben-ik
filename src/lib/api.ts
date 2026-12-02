import get from './fetch'
import type { AxiosError } from 'axios'
import type { Point } from 'geojson'
import type { Panorama, PanoramaResponse } from '../types'

const baseUrl = 'https://api.data.amsterdam.nl/panorama'

function nearestUrl (point: Point, radius: number) {
  const [lon, lat] = point.coordinates
  return `${baseUrl}/panoramas/?near=${lon},${lat}&srid=4326&radius=${radius}&page_size=1`
}

export class PanoramaServiceError extends Error {}

export default async function nearestImage (point: Point, radius = 250): Promise<Panorama> {
  const nearest = await get<PanoramaResponse>(nearestUrl(point, radius)).catch((error: AxiosError) => {
    const status = error.response?.status
    if (status && status >= 500 && status < 600) throw new PanoramaServiceError()
    throw error
  })
  const panorama = nearest?._embedded?.panoramas?.[0]
  if (!panorama?.cubic_img_pattern || !panorama._links?.cubic_img_preview?.href) {
    throw new Error('No usable panorama found')
  }
  return panorama
}
