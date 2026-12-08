// public/photos 의 기본 추천 구도 사진(JPG)에서 앱이 실제로 쓰는 WebP 를 public/photos-webp 에 만든다.
// - NN.webp        : 상세 위 큰 사진. 세로·정사각 사진은 긴 변 1080px 이하, 가로 사진은 높이가 줄지 않게 긴 변 1280px 이하. WebP 품질 74.
// - NN-thumb.webp  : 갤러리 칸용 작은 사진. 짧은 변 320px(10~20KB). 모든 사진마다 만든다.
// - thumb.webp     : 목록용 썸네일. 장소마다 첫 사진의 짧은 변 216px.
// 원본 JPG 는 그대로 두고(사진 이름·가림 기록의 기준 주소), 매번 JPG 에서 새로 만들므로 다시 돌려도 화질이 더 떨어지지 않는다.
// 사진을 바꾸거나 추가한 뒤에는: node scripts/make-webp.mjs
import { readdir, mkdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const SRC = 'public/photos'
const DST = 'public/photos-webp'
const HERO_LONG = 1080 // 세로·정사각 사진의 긴 변
const HERO_LONG_LANDSCAPE = 1280 // 가로 사진: 위 큰 사진은 정사각으로 잘라 보여 주므로 높이를 줄이면 흐려진다
const HERO_QUALITY = 74
const TILE_SHORT = 320
const TILE_QUALITY = 55
const LIST_SHORT = 216
const LIST_QUALITY = 70

const kb = (n) => Math.round(n / 1024)
const out = { jpg: 0, hero: 0, tile: 0, list: 0, files: 0 }

for (const id of (await readdir(SRC, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
  await mkdir(path.join(DST, id), { recursive: true })
  const names = (await readdir(path.join(SRC, id))).filter((n) => /^\d\d\.jpg$/.test(n)).sort()
  for (const name of names) {
    const base = name.slice(0, -4)
    const from = path.join(SRC, id, name)
    out.jpg += (await stat(from)).size
    const meta = await sharp(from).rotate().metadata()
    const landscape = meta.width > meta.height
    const limit = landscape ? HERO_LONG_LANDSCAPE : HERO_LONG
    const hero = path.join(DST, id, `${base}.webp`)
    await sharp(from)
      .rotate()
      .resize({ width: limit, height: limit, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: HERO_QUALITY, effort: 6, smartSubsample: true })
      .toFile(hero)
    const tile = path.join(DST, id, `${base}-thumb.webp`)
    await sharp(from)
      .rotate()
      .resize({ width: TILE_SHORT, height: TILE_SHORT, fit: 'outside', withoutEnlargement: true })
      .webp({ quality: TILE_QUALITY, effort: 6, smartSubsample: true })
      .toFile(tile)
    out.hero += (await stat(hero)).size
    out.tile += (await stat(tile)).size
    out.files += 2
    if (base === '01') {
      const list = path.join(DST, id, 'thumb.webp')
      await sharp(from)
        .rotate()
        .resize({ width: LIST_SHORT, height: LIST_SHORT, fit: 'outside', withoutEnlargement: true })
        .webp({ quality: LIST_QUALITY, effort: 6, smartSubsample: true })
        .toFile(list)
      out.list += (await stat(list)).size
      out.files += 1
    }
  }
}
console.log(
  `JPG ${kb(out.jpg)}KB → 큰 사진 ${kb(out.hero)}KB + 칸 썸네일 ${kb(out.tile)}KB + 목록 썸네일 ${kb(out.list)}KB = ${kb(out.hero + out.tile + out.list)}KB (${out.files}개)`,
)