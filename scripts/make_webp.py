"""public/photos 의 JPG 마다 같은 이름의 WebP 를 public/photos-webp 에 만든다.
앱은 계속 /photos/<id>/01.jpg 주소만 쓰고, vercel.json 의 rewrite 가 WebP 를 받을 수 있는 브라우저에만 이 파일을 대신 내려준다.
사진을 바꾸거나 추가한 뒤에는 scripts/optimize_photos.py 다음에 이걸 다시 돌린다.
사용: python -I scripts/make_webp.py"""
import glob, os
from PIL import Image

SRC, DST = 'public/photos', 'public/photos-webp'
before = after = 0
for path in sorted(glob.glob(f'{SRC}/*/*.jpg')):
    out = os.path.join(DST, os.path.relpath(path, SRC)[:-4] + '.webp')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    Image.open(path).convert('RGB').save(out, 'WEBP', quality=72, method=6)
    before += os.path.getsize(path)
    after += os.path.getsize(out)
print(f'JPG {before / 1e6:.1f}MB -> WebP {after / 1e6:.1f}MB')
