import { mapUrl, type Place } from '../data'
import { photos } from '../photos'
import { Icon } from './Icon'
import { PhotoGallery } from './PhotoGallery'
import { RouteGuide } from './RouteGuide'

// 화면을 꽉 채우는 상세. 위 1/3 은 사진이고 아래로 갈수록 배경색으로 녹아든다.
export function PlaceDetail({ place, onBack }: { place: Place; onBack: () => void }) {
  const hero = place.image ?? photos[place.id]?.[0]?.src
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-background"
      style={{ animation: 'slide-up 280ms ease-out both' }}
    >
      <div className="relative h-1/3 shrink-0 overflow-hidden bg-brand-soft">
        {hero ? (
          <img src={hero} alt={place.name} className="size-full object-cover object-[50%_35%]" />
        ) : (
          <div className="flex size-full items-center justify-center text-brand/50">
            <Icon name="image" className="size-14" strokeWidth={1.25} />
          </div>
        )}
        <div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-background" />
        <button
          onClick={onBack}
          aria-label="뒤로"
          className="absolute top-[calc(env(safe-area-inset-top)+0.75rem)] left-3 flex size-10 items-center justify-center rounded-full bg-background/80 shadow backdrop-blur active:scale-95 min-[820px]:top-12"
        >
          <Icon name="chevron-left" />
        </button>
      </div>

      <div className="relative -mt-8 flex-1 space-y-6 overflow-y-auto px-5 pt-0 pb-[calc(env(safe-area-inset-bottom)+2rem)] [scrollbar-width:none]">
        <header>
          {(place.area || place.time) && (
            <p className="text-sm font-semibold text-brand">
              {place.area}
              {place.time && <span className="text-muted">{place.area && ' · '}{place.time}</span>}
            </p>
          )}
          <h1 className="mt-1 text-3xl font-bold">{place.name}</h1>
        </header>

        <div className="flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-line">
          <Icon name="map-pin" className="text-brand" />
          <p className="min-w-0 flex-1 text-sm leading-snug">{place.address ?? place.area ?? '지도에서 위치 확인'}</p>
          <a
            href={mapUrl(place)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand px-3.5 py-2 text-sm font-semibold text-white active:scale-95"
          >
            지도 보기
            <Icon name="external-link" className="size-4" />
          </a>
        </div>

        {photos[place.id] && <PhotoGallery photos={photos[place.id]} name={place.name} />}

        <RouteGuide place={place} />

        {place.note && <p className="leading-relaxed text-foreground/90">{place.note}</p>}

        {place.photoSpots && place.photoSpots.length > 0 && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <span className="h-5 w-1 rounded-full bg-brand" />
              찍을 사진
            </h2>
            <ul className="space-y-2">
              {place.photoSpots.map((p) => (
                <li key={p.title} className="flex gap-3 rounded-2xl bg-card p-4 ring-1 ring-line">
                  <Icon name="camera" className="mt-0.5 text-brand" />
                  <div>
                    <p className="font-semibold">{p.title}</p>
                    <p className="mt-0.5 text-sm text-muted">{p.tip}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
