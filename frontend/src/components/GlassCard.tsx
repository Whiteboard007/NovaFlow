import type { ReactNode, HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  className?: string
}

export default function GlassCard({ children, className = '', ...props }: Props) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white/80 p-8 shadow-sm backdrop-blur-md ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
