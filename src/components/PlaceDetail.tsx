import { useEffect, useRef, useState } from 'react'
import { mapUrl, type Place } from '../data'
import { useKeepAboveKeyboard } from '../lib/keyboard'
import { isOwner } from '../lib/owner'
import { hidePhoto, preparePhoto, removeUserPhoto, updatePlace, uploadPreparedPhoto } from '../lib/trip'
import { displaySrc, heroOf, orderedPhotos, rememberLocal, tileSrc, type Photo } from '../photos'
import { decodeImage, prefetchImages } from '../lib/prefetch'
import { Icon } from './Icon'
import { PasswordDialog } from './PasswordDialog'
import { PhotoGallery } from './PhotoGallery'
import { CircleProgress } from './ui/circle-progress'

// 화면을 꽉 채우는 상세. 위쪽은 1:1 사진이고 아래로 갈수록 배경색으로 녹아든다.
export function PlaceDetail({
  place,
  tripId,
  canUpload,
  canEdit,
  onBack,
}: {
  place: Place
  tripId: string
  canUpload: boolean
  canEdit: boolean
  onBack: () => void
}) {
  // 추천 구도 사진: 가린 기본 사진을 빼고, 앱에서 올린 사진을 붙여, 꾹 눌러 바꾼 순서(photoOrder)대로.
  // 대표 사진(목록 썸네일)은 그 첫 장이다. 위의 큰 사진은 추천 구도를 옆으로 넘길 때 맨 앞 칸에 온 사진으로 바뀐다.
  const all = orderedPhotos(place)
  const [shownSrc, setShownSrc] = useState<string | null>(null)
  const shown = all.find((ph) => ph.src === shownSrc) ?? all[0]
  const hero = shown?.src ?? place.image
  const heroSrc = hero ? displaySrc(hero) : heroOf(place.id, place.image)
  // 위의 큰 사진 후보: 추천 구도 사진마다 큰 사진 주소와, 따로 있는 작은 사진(기본 사진의 NN-thumb.webp, 올린 사진의 썸네일)을 둔다.
  const heroItems: HeroItem[] = all.length
    ? all.map((ph) => ({ key: ph.src, full: displaySrc(ph.src), small: smallOf(ph) }))
    : heroSrc
      ? [{ key: heroSrc, full: heroSrc }]
      : []
  const heroIndex = Math.max(
    0,
    heroItems.findIndex((it) => it.key === shown?.src),
  )
  // 올리는 중인 사진의 미리보기(로컬 사진). 다 올라가면 목록의 진짜 사진으로 바뀐다.
  const [pending, setPending] = useState<string[]>([])
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [askPassword, setAskPassword] = useState<'photos' | 'memo' | null>(null)
  const [editingPhotos, setEditingPhotos] = useState(false)
  // 메모: 편집 버튼 없이 바로 적고, 포커스가 풀리거나(다른 곳을 누름) 상세를 닫으면 저장한다.
  // 주인 기기가 아니면 처음 누를 때 비밀번호를 한 번 묻는다.
  const [memoUnlocked, setMemoUnlocked] = useState(false)
  const canWriteMemo = canEdit && (memoUnlocked || isOwner())
  const scroller = useRef<HTMLDivElement>(null)
  const memoInput = useRef<HTMLTextAreaElement>(null)
  // 메모를 적는 동안 메모칸이 키보드 위로 올라오게 한다.
  useKeepAboveKeyboard(memoInput, scroller, canWriteMemo)
  const [memo, setMemo] = useState(place.memo ?? '')
  const memoRef = useRef(memo)
  useEffect(() => {
    memoRef.current = memo
  }, [memo])
  const savedMemo = useRef(place.memo ?? '')

  // 다른 기기에서 바뀐 메모는, 지금 적고 있지 않을 때만 받아 온다.
  useEffect(() => {
    savedMemo.current = place.memo ?? ''
    if (document.activeElement !== memoInput.current) setMemo(place.memo ?? '')
  }, [place.memo])

  function saveMemo() {
    const next = memoRef.current.trim()
    if (next === savedMemo.current.trim()) return
    savedMemo.current = next
    updatePlace(tripId, place.id, { memo: next || null })
  }

  // 뒤로가기 등으로 상세가 닫힐 때 blur 가 오지 않을 수 있어, 닫힐 때도 저장한다.
  const saveMemoRef = useRef(saveMemo)
  useEffect(() => {
    saveMemoRef.current = saveMemo
  })
  useEffect(() => () => saveMemoRef.current(), [])

  function remove(i: number) {
    if (!confirm('이 사진을 지울까요?')) return
    const src = all[i]?.src
    const mine = place.userPhotos?.find((u) => u.src === src)
    if (mine) removeUserPhoto(tripId, place.id, mine)
    else if (src) hidePhoto(tripId, place.id, src)
  }

  // 꾹 눌러 끌어서 바꾼 순서를 저장한다.
  function reorder(srcs: string[]) {
    updatePlace(tripId, place.id, { photoOrder: srcs })
  }

  // 한 장 올리기: 줄인 사진을 만들자마자 그 자리에 미리보기를 넣고, 올라간 뒤에도 서버에서 다시 받지 않고 로컬 사진을 그대로 보여 준다.
  async function uploadOne(file: File) {
    const prepared = await preparePhoto(file)
    const preview = URL.createObjectURL(prepared.small)
    setPending((list) => [...list, preview])
    try {
      const photo = await uploadPreparedPhoto(tripId, place.id, prepared)
      if (photo.thumb) rememberLocal(photo.thumb, preview)
      rememberLocal(photo.src, URL.createObjectURL(prepared.big))
    } finally {
      setPending((list) => list.filter((u) => u !== preview))
    }
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return
    const list = Array.from(files)
    setBusy(true)
    setError(null)
    setDone(0)
    setTotal(list.length)
    try {
      // 한 장씩 차례로 올리면 오래 걸려서, 동시에 3장까지 올린다.
      let next = 0
      await Promise.all(
        Array.from({ length: Math.min(3, list.length) }, async () => {
          while (next < list.length) {
            await uploadOne(list[next++])
            setDone((n) => n + 1)
          }
        }),
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : '사진을 올리지 못했어요.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  // 상세를 열면 갤러리 칸(작은 사진)을 먼저, 그다음 큰 보기용 사진을 미리 받아 둔다.
  const galleryKey = all.map((ph) => ph.src).join('|')
  useEffect(
    () => prefetchImages([...all.map(tileSrc), ...all.map((ph) => displaySrc(ph.src))]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [galleryKey],
  )

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col overflow-hidden overscroll-none bg-background"
      style={{ animation: 'slide-up 280ms ease-out both' }}
    >
      <div className="relative aspect-square max-h-[55%] w-full shrink-0 overflow-hidden bg-brand-soft">
        {hero ? (
          <DetailHero items={heroItems} index={heroIndex} alt={place.name} />
        ) : (
          <div className="flex size-full items-center justify-center text-brand/50">
            <Icon name="image" className="size-14" strokeWidth={1.25} />
          </div>
        )}
        <div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-background" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[calc(var(--safe-area-top)+3.5rem)] bg-linear-to-b from-black/40 to-transparent" />
        <button
          onClick={() => {
            saveMemo()
            onBack()
          }}
          aria-label="뒤로"
          className="absolute top-[max(0.75rem,var(--safe-area-top))] left-3 flex size-10 items-center justify-center rounded-full bg-background/80 shadow backdrop-blur active:scale-95 min-[820px]:top-12"
        >
          <Icon name="chevron-left" />
        </button>
      </div>

      <div ref={scroller} className="relative -mt-8 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pt-0 pb-[calc(max(2rem,var(--safe-area-bottom))+var(--obscured-bottom))] [scrollbar-width:none]">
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

        {(all.length > 0 || canUpload) && (
          <div>
            <PhotoGallery
              photos={all}
              name={place.name}
              pending={pending}
              onRemove={editingPhotos ? remove : undefined}
              onReorder={canEdit && (editingPhotos || isOwner()) ? reorder : undefined}
              onFirstChange={setShownSrc}
              action={
                canUpload && (
                  <button
                    onClick={() => (editingPhotos || isOwner() ? setEditingPhotos((v) => !v) : setAskPassword('photos'))}
                    className="rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-muted ring-1 ring-line active:scale-95"
                  >
                    {editingPhotos ? '완료' : '편집'}
                  </button>
                )
              }
              leading={
                canUpload &&
                editingPhotos && (
                  <>
                    <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
                    <button
                      onClick={() => input.current?.click()}
                      disabled={busy}
                      className="flex size-32 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line text-sm font-semibold text-brand active:bg-brand-soft disabled:opacity-60"
                    >
                      {busy ? (
                        <>
                          <CircleProgress value={done} max={total}>
                            {done}/{total}
                          </CircleProgress>
                          올리는 중
                        </>
                      ) : (
                        <>
                          <Icon name="plus" />
                          사진 추가
                        </>
                      )}
                    </button>
                  </>
                )
              }
            />
            {error && <p className="mt-2 rounded-xl bg-brand-soft p-3 text-sm text-brand">{error}</p>}
          </div>
        )}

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

        {place.stations && place.stations.length > 0 && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <span className="h-5 w-1 rounded-full bg-brand" />
              내리는 역
            </h2>
            <ul className="space-y-2">
              {place.stations.map((st, i) => (
                <li
                  key={st.name}
                  className={
                    i === 0
                      ? 'flex items-center gap-3 rounded-2xl bg-brand-soft p-4 ring-1 ring-brand/30'
                      : 'flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-line'
                  }
                >
                  <Icon name="train-front" className="text-brand" />
                  <p className="min-w-0 flex-1 font-semibold">
                    {st.name}
                    {i === 0 && <span className="ml-2 text-xs font-semibold text-brand">가장 가까움</span>}
                  </p>
                  <p className="shrink-0 text-sm text-muted">도보 {st.minutes}분</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(canEdit || place.memo) && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <span className="h-5 w-1 rounded-full bg-brand" />
              메모
            </h2>
            {canWriteMemo ? (
              <textarea
                ref={memoInput}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                onBlur={saveMemo}
                placeholder="출구 번호, 환승 팁, 예약 정보 등을 적어 두세요"
                className="field-sizing-content min-h-28 w-full resize-none rounded-2xl bg-card p-4 text-sm leading-relaxed ring-1 ring-line outline-none focus:ring-2 focus:ring-brand"
              />
            ) : (
              <p
                onClick={canEdit ? () => setAskPassword('memo') : undefined}
                className="min-h-16 rounded-2xl bg-card p-4 text-sm leading-relaxed whitespace-pre-wrap ring-1 ring-line"
              >
                {place.memo || <span className="text-muted">{canEdit ? '눌러서 메모를 적어 보세요.' : '아직 메모가 없어요.'}</span>}
              </p>
            )}
          </section>
        )}
      </div>
      {askPassword && (
        <PasswordDialog
          onClose={() => setAskPassword(null)}
          onSuccess={() => {
            if (askPassword === 'memo') {
              setMemoUnlocked(true)
              requestAnimationFrame(() => memoInput.current?.focus())
            } else setEditingPhotos(true)
            setAskPassword(null)
          }}
        />
      )}
    </div>
  )
}

type HeroItem = {
  /** 추천 구도 사진의 src(기록용 .jpg 주소). 없으면 장소 image 주소. */
  key: string
  /** 큰 사진 주소 */
  full: string
  /** 따로 있는 작은 사진 주소(기본 사진의 NN-thumb.webp, 올린 사진의 썸네일). 큰 사진이 아직 디코딩 전일 때 바로 보여 준다. */
  small?: string
}

// 큰 사진 <img> 를 미리 붙여 둘 범위: 지금 사진 기준 앞 1장, 뒤 3장(넘기는 방향은 보통 뒤쪽).
const HERO_BEHIND = 1
const HERO_AHEAD = 3

/** 사진에 따로 있는 작은 사진(갤러리 칸에 쓰는 것과 같은 사진이라 이미 받아 둔 경우가 많다). */
function smallOf(ph: Photo): string | undefined {
  const small = ph.thumb ? displaySrc(ph.thumb) : undefined
  return small && small !== displaySrc(ph.src) ? small : undefined
}

// 상세 위 큰 사진.
// 아이폰(사파리·설치한 앱)은 캐시에 있는 사진이라도 새 <img> 를 붙이면 다시 디코딩하느라 늦게 그린다. 그래서
// 사진마다 <img> 를 하나씩 미리 붙여 두고(앞뒤 몇 장) img.decode() 로 디코딩까지 끝내 둔 뒤, 추천 구도를 넘길 때는
// 보이기/숨기기만 바꾼다. 바뀐 사진이 아직 디코딩 전이면 따로 있는 작은 사진을 바로 보여 주고, 작은 사진도 없으면
// 바로 전에 보여 준 큰 사진을 그대로 두었다가 디코딩이 끝나면 곧바로(겹쳐 흐려지는 전환 없이) 바꾼다.
function DetailHero({ items, index, alt }: { items: HeroItem[]; index: number; alt: string }) {
  // 이 상세 화면에서 디코딩까지 끝난 사진 주소
  const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set())
  // 마지막으로 큰 사진까지 보여 준 주소
  const [held, setHeld] = useState<string | undefined>(undefined)

  const current = items[index]

  const markReady = (u: string) =>
    setReady((prev) => {
      if (prev.has(u)) return prev
      const next = new Set(prev)
      next.add(u)
      return next
    })

  // 미리 붙여 둘 <img>: 앞 1장 ~ 뒤 3장(+ 따로 있는 작은 사진)
  const layers: string[] = []
  const add = (u?: string) => {
    if (u && !layers.includes(u)) layers.push(u)
  }
  for (let i = Math.max(0, index - HERO_BEHIND); i <= Math.min(items.length - 1, index + HERO_AHEAD); i++) {
    add(items[i].small)
    add(items[i].full)
  }

  // 디코딩 순서: 지금 큰 사진 → 뒤 사진들 → 앞 사진 (큰 사진을 먼저, 그 사진의 작은 사진은 다음에)
  const decodeUrls: string[] = []
  const queue = (u?: string) => {
    if (u && !decodeUrls.includes(u)) decodeUrls.push(u)
  }
  for (const d of [0, 1, 2, 3, -1]) {
    const it = items[index + d]
    if (!it) continue
    queue(it.full)
    queue(it.small)
  }
  const decodeKey = decodeUrls.join('\n')
  useEffect(() => {
    let alive = true
    void (async () => {
      for (const u of decodeKey ? decodeKey.split('\n') : []) {
        const ok = await decodeImage(u)
        if (!alive) return
        if (ok) markReady(u)
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decodeKey])

  const fullReady = !!current && ready.has(current.full)
  if (fullReady && current && held !== current.full) setHeld(current.full)

  // 맨 위에 보일 사진: 디코딩이 끝난 큰 사진 → 따로 있는 작은 사진 → 바로 전에 보여 준 큰 사진
  let front: string | undefined
  if (!current) front = undefined
  else if (fullReady) front = current.full
  else if (current.small) front = current.small
  else front = held && held !== current.full ? held : current.full
  add(held)
  add(front)

  // 그리는 순서(DOM 순서 = 아래에서 위): 미리 붙여 둔 사진 → 바로 전에 보여 준 사진 → 맨 위 사진.
  // z-index 를 주면 위에 덮는 그라데이션(배경색으로 녹아드는 부분)보다 사진이 위로 올라오므로 DOM 순서로만 쌓는다.
  const paintOrder = layers.filter((u) => u !== held && u !== front)
  if (held && held !== front) paintOrder.push(held)
  if (front) paintOrder.push(front)

  const markDecoded = (u: string, el: HTMLImageElement) => {
    const finish = () => {
      if (el.naturalWidth > 0) markReady(u)
    }
    if (typeof el.decode === 'function') el.decode().then(finish, () => {})
    else finish()
  }

  return (
    <>
      {paintOrder.map((u) => {
        // 맨 위 사진과, 그 아래 깔아 둘 바로 전 사진만 보이게 한다. 나머지는 디코딩만 미리 해 두고 숨긴다.
        const on = u === front || (!!held && u === held && held !== current?.full)
        return (
          <img
            key={u}
            src={u}
            alt={u === front ? alt : ''}
            aria-hidden={u !== front}
            decoding="async"
            fetchPriority={current && u === current.full ? 'high' : 'low'}
            draggable={false}
            onLoad={(e) => markDecoded(u, e.currentTarget)}
            className={`absolute inset-0 size-full object-cover object-[50%_35%] ${on ? 'opacity-100' : 'opacity-0'}`}
          />
        )
      })}
    </>
  )
}
