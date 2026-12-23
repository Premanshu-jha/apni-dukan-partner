import type { ReactNode } from 'react'

const Icon = ({ children, size = 22 }: { children: ReactNode; size?: number }) => (
  <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    {children}
  </svg>
)

export const EyeIcon = () => (
  <Icon>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
)
export const PlayIcon = ({ size = 30 }: { size?: number }) => (
  <Icon size={size}>
    <circle cx="12" cy="12" r="10" />
    <path d="M10 8.5 15.5 12 10 15.5Z" fill="currentColor" />
  </Icon>
)
export const PeopleIcon = () => (
  <Icon size={28}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19c.5-3.4 3-5 6-5s5.5 1.6 6 5M16 5.4a3 3 0 0 1 0 5.4M17.5 14.3c2 .6 3.3 2.2 3.6 4.7" />
  </Icon>
)
export const PenIcon = () => (
  <Icon size={18}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" />
  </Icon>
)
export const CameraIcon = () => (
  <Icon size={26}>
    <path d="M4 8h3l1.5-2.5h7L17 8h3v11H4Z" />
    <circle cx="12" cy="13" r="3.5" />
  </Icon>
)
export const PhoneIcon = () => (
  <Icon>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.500 3.500 5.600A1.500 1.500 0 0 1 5 4Z" />
  </Icon>
)
export const CrossIcon = () => (
  <Icon size={26}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
)
export const WifiOffIcon = ({ size = 20 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M3 3l18 18M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5-2.7M19 12.9a10 10 0 0 0-3-2M2 9a15 15 0 0 1 4-2.6M22 9A15 15 0 0 0 10 5.2M12 20h.01" />
  </Icon>
)
export const ShareIcon = () => (
  <Icon>
    <path d="M12 15V4M8 7.500 12 3.500l4 4M5 12v8h14v-8" />
  </Icon>
)
export const WhatsAppIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="currentColor">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.2.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.6-.3Z" />
  </svg>
)
