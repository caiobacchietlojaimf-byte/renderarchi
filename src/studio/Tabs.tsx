import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

/** Abas com endereço próprio. A primeira fica no endereço da página. */
export default function Tabs({ base, label, tabs }: { base: string; label: string; tabs: { id: string; label: string }[] }) {
  const { pathname } = useLocation()
  const nav = useRef<HTMLElement>(null)
  // No celular as abas rolam: a atual fica sempre à vista.
  useEffect(() => {
    const box = nav.current
    const tab = box?.querySelector<HTMLElement>('[aria-current]')
    if (box && tab) box.scrollLeft = tab.offsetLeft - 24
  }, [pathname])
  return (
    <nav ref={nav} aria-label={label} className="relative -mx-5 mb-8 overflow-x-auto border-b border-line px-5 sm:mx-0 sm:px-0">
      <ul className="flex gap-7">
        {tabs.map((tab, index) => (
          <li key={tab.id}>
            <NavLink
              to={index ? `${base}/${tab.id}` : base} end
              className={({ isActive }) => `block border-b-2 py-3 font-medium whitespace-nowrap ${isActive ? 'border-ink text-ink' : 'border-transparent text-soft hover:text-ink'}`}
            >
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
