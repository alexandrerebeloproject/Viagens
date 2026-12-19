import { useEffect } from 'react'
import { CircleMarker, LayersControl, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export interface MapMarker {
  id: string
  lat: number
  lon: number
  label: string
  kind: 'hotel' | 'atracao' | 'restaurante' | 'outro'
  detail?: string
  /** Se definido, mostra um pino numerado (ex.: ordem das paragens do dia). */
  number?: number
  /** Etiqueta curta (ex.: preço «150 €») mostrada no próprio pino. */
  tag?: string
}

export const KIND_STYLE: Record<MapMarker['kind'], { color: string; label: string }> = {
  hotel: { color: '#2563eb', label: 'Hotéis' },
  atracao: { color: '#c2410c', label: 'Atrações' },
  restaurante: { color: '#15803d', label: 'Restaurantes' },
  outro: { color: '#6b21a8', label: 'Outros' },
}

function FitBounds({ markers }: { markers: MapMarker[] }) {
  const map = useMap()
  // Chave estável: só reajusta quando os pontos mudam (e não a cada render).
  const key = markers.map((m) => `${m.id}:${m.lat}:${m.lon}`).join('|')
  useEffect(() => {
    if (!key) return
    const pts = key.split('|').map((k) => k.split(':').slice(-2).map(Number) as [number, number])
    map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 16, animate: false })
  }, [map, key])
  return null
}

const numIcon = (n: number, color: string) =>
  L.divIcon({
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div style="width:26px;height:26px;border-radius:50%;background:${color};color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font:600 13px system-ui">${n}</div>`,
  })

/** Pino redondo (cor do tipo) com a etiqueta curta ao lado, ex.: o preço do hotel. O ativo cresce e ganha um anel dourado. */
const tagIcon = (txt: string, color: string, ativo: boolean) =>
  L.divIcon({
    className: '',
    iconSize: undefined,
    iconAnchor: [11, 11],
    html: `<div style="display:flex;align-items:center;gap:4px;white-space:nowrap;${ativo ? 'transform:scale(1.2);transform-origin:11px 11px;' : ''}">`
      + `<span style="width:22px;height:22px;flex:none;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 0 0 ${ativo ? '3px #e2b86b' : '0 transparent'},0 1px 5px rgba(0,0,0,.45)"></span>`
      + `<span style="padding:2px 7px;border-radius:999px;background:${ativo ? '#0a0f1a' : '#fff'};color:${ativo ? '#f3d9a4' : '#1e3a8a'};box-shadow:0 1px 5px rgba(0,0,0,.35);font:700 12px system-ui">${txt.replace(/[<>&]/g, '')}</span></div>`,
  })

export default function MapView({ markers, height = 380, route = false, onSelect, realce }: { markers: MapMarker[]; height?: number; route?: boolean; onSelect?: (id: string) => void; realce?: string }) {
  if (!markers.length) {
    return <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-600">Sem localizações para mostrar no mapa.</p>
  }
  const kinds = [...new Set(markers.map((m) => m.kind))]
  return (
    <div className="space-y-2">
      <div style={{ height }} className="relative isolate z-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
        <MapContainer center={[markers[0].lat, markers[0].lon]} zoom={13} scrollWheelZoom={false} zoomAnimation={false} fadeAnimation={false} markerZoomAnimation={false} style={{ height: '100%', width: '100%' }}>
          <LayersControl position="topright">
            <LayersControl.BaseLayer checked name="Mapa">
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Terreno">
              <TileLayer maxZoom={17} subdomains="abc" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, <a href="http://viewfinderpanoramas.org">SRTM</a> | &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png" />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Satélite">
              <TileLayer maxZoom={18} attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community" url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" />
            </LayersControl.BaseLayer>
          </LayersControl>
          <FitBounds markers={markers} />
          {route && markers.length > 1 && (
            <Polyline positions={markers.map((m) => [m.lat, m.lon] as [number, number])} pathOptions={{ color: '#c19a54', weight: 4, opacity: 0.8, dashArray: '6 6' }} />
          )}
          {markers.map((m) => m.tag ? (
            <Marker key={m.id} position={[m.lat, m.lon]} icon={tagIcon(m.tag, KIND_STYLE[m.kind].color, realce === m.id)} zIndexOffset={realce === m.id ? 1000 : 0}
              title={m.label} eventHandlers={onSelect ? { click: () => onSelect(m.id) } : undefined}>
              {!onSelect && <Popup><strong>{m.label}</strong>{m.detail && <><br />{m.detail}</>}</Popup>}
            </Marker>
          ) : m.number != null ? (
            <Marker key={m.id} position={[m.lat, m.lon]} icon={numIcon(m.number, KIND_STYLE[m.kind].color)}>
              <Popup><strong>{m.number}. {m.label}</strong>{m.detail && <><br />{m.detail}</>}</Popup>
            </Marker>
          ) : (
            <CircleMarker key={m.id} center={[m.lat, m.lon]} radius={9} pathOptions={{ color: '#fff', weight: 2, fillColor: KIND_STYLE[m.kind].color, fillOpacity: 0.95 }}>
              <Popup><strong>{m.label}</strong>{m.detail && <><br />{m.detail}</>}</Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      <ul className="flex flex-wrap gap-3 text-xs" aria-label="Legenda do mapa">
        {kinds.map((k) => (
          <li key={k} className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-full" style={{ background: KIND_STYLE[k].color }} />{KIND_STYLE[k].label}
          </li>
        ))}
      </ul>
    </div>
  )
}
