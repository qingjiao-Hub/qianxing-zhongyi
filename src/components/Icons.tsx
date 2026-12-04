import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

function Base({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

export function IconHome(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M3.5 10.6 12 3.8l8.5 6.8" />
      <path d="M5.7 9.4v9.8h12.6V9.4" />
      <path d="M9.8 19.2v-5.1h4.4v5.1" />
    </Base>
  )
}

export function IconBook(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 5.2A2.2 2.2 0 0 1 6.2 3h13.3v16.1H6.4A2.4 2.4 0 0 0 4 21.5Z" />
      <path d="M4 18.9V5.2" />
      <path d="M8 7.4h7.5M8 10.9h5.4" />
    </Base>
  )
}

export function IconScroll(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.6 6.5c0-1.1.9-2 2-2h10.8c1.1 0 2 .9 2 2v1.1H4.6Z" />
      <path d="M4.6 7.6v10.3c0 1.6 1.2 2.5 2.5 2.5h9.6c1.5 0 2.7-1 2.7-2.5V7.6" />
      <path d="M8.7 11.4h6.6M8.7 14.9h4.3" />
    </Base>
  )
}

export function IconBooks(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.2 5.1h5.3v15.1H4.2zM9.5 3.8h5.3v16.4H9.5zM14.8 6.2l4.9-1 2.8 13.8-4.9 1z" />
      <path d="M6.1 8.2h1.4M11.6 7.1h1.3" />
    </Base>
  )
}

export function IconStudy(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M3.8 7.2 12 3.5l8.2 3.7L12 10.9Z" />
      <path d="M6.7 10.2v5.1c0 1.4 2.4 2.6 5.3 2.6s5.3-1.2 5.3-2.6v-5.1M20.2 7.2v6.2" />
    </Base>
  )
}

export function IconSearch(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </Base>
  )
}

export function IconSettings(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 3.2l1.1 2.1 2.3.4 1.6-1.8 2.1 2.1-1.8 1.6.4 2.3 2.1 1.1v2.2l-2.1 1.1-.4 2.3 1.8 1.6-2.1 2.1-1.6-1.8-2.3.4-1.1 2.1H9.8l-1.1-2.1-2.3-.4-1.6 1.8-2.1-2.1 1.8-1.6-.4-2.3-2.1-1.1V9.8l2.1-1.1.4-2.3-1.8-1.6 2.1-2.1 1.6 1.8 2.3-.4L9.8 3.2Z" />
      <circle cx="12" cy="12" r="3.2" />
    </Base>
  )
}

export function IconChart(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <path d="M7.5 16.5v-4.2M12 16.5V8.2M16.5 16.5v-6.7" />
    </Base>
  )
}

export function IconList(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M8.5 6h11.5M8.5 12h11.5M8.5 18h11.5" />
      <path d="M4.2 6h.2M4.2 12h.2M4.2 18h.2" strokeWidth={2.4} />
    </Base>
  )
}

export function IconUpload(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 15.5V3.8M7.4 8.4 12 3.8l4.6 4.6" />
      <path d="M4 14.8v4.4a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-4.4" />
    </Base>
  )
}

export function IconFile(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6 2.8h7.2L18.5 8v13.2H6Z" />
      <path d="M13.2 2.8V8h5.3" />
      <path d="M9 12.5h6M9 16h4.2" />
    </Base>
  )
}

export function IconChevronLeft(props: IconProps) {
  return (
    <Base {...props}>
      <path d="m14.5 5.5-7 6.5 7 6.5" />
    </Base>
  )
}

export function IconChevronRight(props: IconProps) {
  return (
    <Base {...props}>
      <path d="m9.5 5.5 7 6.5-7 6.5" />
    </Base>
  )
}

export function IconEye(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M2.8 12s3.3-6 9.2-6 9.2 6 9.2 6-3.3 6-9.2 6-9.2-6-9.2-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </Base>
  )
}

export function IconEyeOff(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 4.5 20 20" />
      <path d="M9.9 6.3A9.7 9.7 0 0 1 12 6c5.9 0 9.2 6 9.2 6a16 16 0 0 1-3 3.6" />
      <path d="M6.2 7.7A16.8 16.8 0 0 0 2.8 12s3.3 6 9.2 6a9.5 9.5 0 0 0 4-.9" />
      <path d="M10.3 10.3a2.5 2.5 0 0 0 3.4 3.4" />
    </Base>
  )
}

export function IconKeyboard(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3.2" y="6" width="17.6" height="12" rx="2.2" />
      <path d="M6.5 9.5h.1M9.6 9.5h.1M12.7 9.5h.1M15.8 9.5h.1M18.9 9.5h.1M6.5 12.7h.1M9.6 12.7h.1M12.7 12.7h.1M15.8 12.7h.1M18.9 12.7h.1M8 15.6h8" />
    </Base>
  )
}

export function IconMic(props: IconProps) {  return (
    <Base {...props}>
      <rect x="9" y="2.8" width="6" height="11.2" rx="3" />
      <path d="M5.8 11.4v.7a6.2 6.2 0 0 0 12.4 0v-.7" />
      <path d="M12 18.3v2.9M9.2 21.2h5.6" />
    </Base>
  )
}

export function IconPlay(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M8 5.2 19 12 8 18.8Z" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function IconPause(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="7" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.6" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function IconStop(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function IconTrash(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M6.8 7l.8 13h8.8l.8-13" />
      <path d="M10.2 10.5v6M13.8 10.5v6" />
    </Base>
  )
}

export function IconX(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />
    </Base>
  )
}

export function IconCheck(props: IconProps) {
  return (
    <Base {...props}>
      <path d="m4.5 12.5 5 5 10-11" />
    </Base>
  )
}

export function IconFlame(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12.3 21c3.7 0 6.4-2.6 6.4-6.1 0-2.5-1.4-4.7-3.6-6.4-.5 2-1.7 3.2-3.1 3.8.2-3.6-1.5-6.1-3.5-8.1.1 3-1.2 4.6-2.3 6.3A7 7 0 0 0 5 14.7C5 18.3 8 21 12.3 21Z" />
      <path d="M12.1 17.7c1.5 0 2.6-1.1 2.6-2.6 0-1.1-.6-2-1.6-2.8-.2.8-.7 1.3-1.3 1.6.1-1.5-.6-2.5-1.4-3.3 0 1.3-.5 1.9-.9 2.6a3.4 3.4 0 0 0 2.6 4.5Z" />
    </Base>
  )
}

export function IconCalendar(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3.5" y="5.2" width="17" height="15.3" rx="2.3" />
      <path d="M7.5 2.8v4.4M16.5 2.8v4.4M3.5 9.5h17" />
      <path d="M8 13h2M14 13h2M8 16.6h2M14 16.6h2" />
    </Base>
  )
}

export function IconMail(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.4" />
      <path d="m4 7 8 6 8-6" />
    </Base>
  )
}

export function IconArrowRight(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 12h15M14 7l5 5-5 5" />
    </Base>
  )
}

export function IconRotate(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.6 9.2A8 8 0 1 1 4 13" />
      <path d="M4.2 4.2v5.4h5.4" />
    </Base>
  )
}

export function IconAlert(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.7" />
      <path d="M12 7.6v5.1M12 16.2v.2" />
    </Base>
  )
}

export function IconInfo(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.8" />
      <path d="M12 10.7v5.1M12 7.6v.2" />
    </Base>
  )
}

export function IconVolume(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 9.5h3.2L12 5.8v12.4L7.2 14.5H4Z" />
      <path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4" />
    </Base>
  )
}

export function IconCopy(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="8.5" y="8.5" width="11.8" height="11.8" rx="2" />
      <path d="M15.5 8.5V5.7a2 2 0 0 0-2-2H5.7a2 2 0 0 0-2 2v7.8a2 2 0 0 0 2 2h2.8" />
    </Base>
  )
}

export function IconSparkle(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 3.5c.5 3.8 1.7 5 5.5 5.5-3.8.5-5 1.7-5.5 5.5-.5-3.8-1.7-5-5.5-5.5 3.8-.5 5-1.7 5.5-5.5Z" />
      <path d="M18 15.5c.2 1.4.6 1.8 2 2-1.4.2-1.8.6-2 2-.2-1.4-.6-1.8-2-2 1.4-.2 1.8-.6 2-2Z" />
    </Base>
  )
}

export function IconPencil(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.6 19.4h3.7L19 8.7a2.1 2.1 0 0 0-3-3L5.3 16.4Z" />
      <path d="M14.8 6.9l2.3 2.3" />
    </Base>
  )
}
