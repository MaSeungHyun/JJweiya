import { useState } from 'react'
import { loginOwner } from '../lib/owner'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'

export function PasswordDialog({ onSuccess, onClose }: { onSuccess: () => void; onClose: () => void }) {
  const [value, setValue] = useState('')
  const [wrong, setWrong] = useState(false)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form
          className="px-5 pt-5 pb-[1.25rem]"
          onSubmit={(e) => {
            e.preventDefault()
            if (loginOwner(value)) onSuccess()
            else setWrong(true)
          }}
        >
          <DialogTitle className="text-lg font-bold">비밀번호</DialogTitle>
          {/* 화면에는 안 보이고 화면 낭독기만 읽는다(Radix Dialog 는 설명이 없으면 경고를 낸다). */}
          <DialogDescription className="sr-only">편집 비밀번호를 입력합니다.</DialogDescription>
          <input
            type="password"
            autoFocus
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setWrong(false)
            }}
            placeholder="비밀번호"
            className="mt-4 w-full rounded-xl bg-card px-3.5 py-3 text-sm ring-1 ring-line outline-none focus:ring-2 focus:ring-brand"
          />
          {wrong && <p className="mt-2 text-sm text-brand">비밀번호가 맞지 않아요.</p>}
          <button type="submit" className="mt-4 w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white active:scale-[0.99]">
            확인
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
