const PATHS = {
  today: 'M4 12h2M18 12h2M6 8v8M18 8v8M9 6v12M15 6v12M9 12h6',
  week: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4',
  progress: 'M4 20V4M4 20h16M8 15l4-5 3 3 5-7',
  more: 'M4 7h16M4 12h16M4 17h10',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  swap: 'M4 8h14l-4-4M20 16H6l4 4',
  skip: 'M6 5l9 7-9 7zM18 5v14',
  hurt: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  note: 'M5 4h14v16H5zM8 9h8M8 13h5',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  play: 'M7 4l13 8-13 8z',
  stop: 'M6 6h12v12H6z',
  timer: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 100-16 8 8 0 000 16z',
  half: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 4v16',
  circle: 'M12 4a8 8 0 100 16 8 8 0 000-16z',
  dash: 'M12 4a8 8 0 100 16 8 8 0 000-16zM8 12h8',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  bike: 'M6 18a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM18 18a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM6 14.5L9.5 8H15l3 6.5M9.5 8L13 14.5H6M14 5h2',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  trash: 'M5 7h14M10 4h4M7 7l1 13h8l1-13',
  star: 'M12 4l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L12 16.3 7 19.2l1.2-5.6L4 9.8l5.6-.6z',
  gear: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
  save: 'M12 4v11M7 10l5 5 5-5M5 20h14',
} as const
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
  )
}
