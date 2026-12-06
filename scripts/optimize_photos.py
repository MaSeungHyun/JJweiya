"""public/photos 의 추천 구도 사진을 줄인다. 파일 이름은 그대로 두고 내용만 다시 압축한다.
- 긴 변 1280px 이하, 진행형(progressive) JPEG, 품질 72, 메타데이터 제거
- 장소마다 첫 사진으로 목록용 작은 thumb.jpg 를 만든다 (짧은 변 216px)
이미 줄인 사진(진행형 JPEG)은 건너뛰므로 다시 돌려도 화질이 더 떨어지지 않는다.
사용: python -I scripts/optimize_photos.py"""
import glob, os
from PIL import Image, ImageOps

ROOT = 'public/photos'
before = after = 0
for path in sorted(glob.glob(f'{ROOT}/*/[0-9][0-9].jpg')):
    size = os.path.getsize(path)
    before += size
    img = Image.open(path)
    if not img.info.get('progressive'):
        img = ImageOps.exif_transpose(img).convert('RGB')
        img.thumbnail((1280, 1280), Image.LANCZOS)
        img.save(path, 'JPEG', quality=72, optimize=True, progressive=True)
    after += os.path.getsize(path)
    if path.endswith('01.jpg'):
        t = Image.open(path).convert('RGB')
        s = 216 / min(t.size)
        t = t.resize((round(t.width * s), round(t.height * s)), Image.LANCZOS)
        t.save(os.path.join(os.path.dirname(path), 'thumb.jpg'), 'JPEG', quality=70, optimize=True, progressive=True)
print(f'{before / 1e6:.1f}MB -> {after / 1e6:.1f}MB')
