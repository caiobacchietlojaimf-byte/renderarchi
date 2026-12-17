import { Link } from 'react-router-dom'

export default function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5" aria-label="RenderAI, página inicial">
      <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
        <path d="M3 3.75h9v16.5H3z" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 3h9.5v18H12z" fill="currentColor" />
        <circle cx="16.75" cy="9" r="2.3" className="fill-clay" />
      </svg>
      <span className="title text-xl leading-none normal-case">RenderAI</span>
    </Link>
  )
}
