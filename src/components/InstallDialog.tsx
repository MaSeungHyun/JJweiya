import type { ReactNode } from 'react'
import { isAndroid, isInApp, isIOS, isIOSOtherBrowser, isKakao, isStandalone, kakaoOpenExternal, promptInstall, useCanPrompt } from '../lib/install'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">{n}</span>
      <span className="pt-0.5 text-sm leading-relaxed">{children}</span>
    </li>
  )
}

// 홈 화면에 추가 안내. 할 수 있으면 설치 창을 바로 띄우고, 안 되는 환경(iOS·앱 안 브라우저)은 순서를 보여 준다.
export function InstallDialog({ onClose }: { onClose: () => void }) {
  const canPrompt = useCanPrompt()
  const installed = isStandalone()

  let body: ReactNode
  if (installed) {
    body = <p className="text-sm text-muted">이미 홈 화면 앱으로 쓰고 있어요.</p>
  } else if (canPrompt) {
    body = (
      <button
        onClick={async () => {
          if (await promptInstall()) onClose()
        }}
        className="w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white active:scale-[0.99]"
      >
        홈 화면에 추가
      </button>
    )
  } else if (isInApp) {
    body = (
      <>
        <p className="text-sm leading-relaxed text-muted">
          앱 안 브라우저에서는 홈 화면에 추가할 수 없어요. {isIOS ? '사파리' : '크롬'}로 연 다음 다시 시도해 주세요.
        </p>
        {isKakao ? (
          <a
            href={kakaoOpenExternal()}
            className="mt-4 block w-full rounded-xl bg-brand py-3 text-center text-sm font-semibold text-white active:scale-[0.99]"
          >
            {isIOS ? '사파리' : '기본 브라우저'}로 열기
          </a>
        ) : (
          <ol className="mt-4 space-y-3">
            <Step n={1}>오른쪽 위(또는 아래) 메뉴 버튼을 눌러요.</Step>
            <Step n={2}>"다른 브라우저로 열기" 또는 "{isIOS ? 'Safari로 열기' : 'Chrome으로 열기'}"를 골라요.</Step>
          </ol>
        )}
      </>
    )
  } else if (isIOS) {
    body = (
      <ol className="space-y-3">
        <Step n={1}>
          {isIOSOtherBrowser ? '주소창 옆' : '아래쪽'} <b>공유 버튼</b>을 눌러요. 안 보이면 <b>⋯</b> 버튼을 먼저 눌러요.
        </Step>
        <Step n={2}>
          목록을 내려 <b>홈 화면에 추가</b>를 골라요.
        </Step>
        <Step n={3}>
          오른쪽 위 <b>추가</b>를 누르면 홈 화면에 아이콘이 생겨요.
        </Step>
      </ol>
    )
  } else if (isAndroid) {
    body = (
      <ol className="space-y-3">
        <Step n={1}>
          오른쪽 위 <b>⋮</b> 메뉴를 눌러요.
        </Step>
        <Step n={2}>
          <b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 골라요.
        </Step>
      </ol>
    )
  } else {
    body = <p className="text-sm leading-relaxed text-muted">휴대폰 브라우저에서 이 주소를 열면 홈 화면에 추가할 수 있어요.</p>
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div className="px-5 pt-5 pb-[1.25rem]">
          <DialogTitle className="text-lg font-bold">홈 화면에 추가하기</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted">
            앱처럼 화면 가득, 주소창 없이 바로 열 수 있어요.
          </DialogDescription>
          <div className="mt-5">{body}</div>
          <button onClick={onClose} className="mt-3 w-full py-2 text-sm font-semibold text-muted active:opacity-70">
            닫기
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
