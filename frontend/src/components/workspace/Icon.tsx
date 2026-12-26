const paths = {chat:'M20 15a4 4 0 0 1-4 4H9l-5 3V7a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4z M8 9h8M8 13h5',
  image:'M6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18V6Q3 3 6 3 M3 17l5-5 4 4 4-5 5 6 M14 8a1 1 0 1 0 0-.1',
  knowledge:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6V20',
  video:'M4 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2 M16 10l6-4v12l-6-4',
  plus:'M4 12h16M12 4v16',
  expand:'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',
  copy:'M8 8h12v13H8zM4 16V3h12',
  quote:'M4 14h6V8H4v7q0 4 5 4 M14 14h6V8h-6v7q0 4 5 4',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  down:'M12 4v16M5 13l7 7 7-7',
  up:'M12 20V4M5 11l7-7 7 7',
  right:'M9 6l6 6-6 6',
  close:'M5 5l14 14M5 19L19 5'}

export default function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}
