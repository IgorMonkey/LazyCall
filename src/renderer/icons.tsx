const artwork = {
  search: <><circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" /></>,
  globe: <><circle cx="12" cy="12" r="9.5" /><path d="M2.5 12h19M12 2.5c-5.3 4-5.3 15 0 19 5.3-4 5.3-15 0-19Z" strokeWidth="1.6" /></>,
  archive: <path d="M4 4h16q1 0 1 1v3H3V5q0-1 1-1ZM5 8v10q0 2 2 2h10q2 0 2-2V8M10 12h4" />,
  move: <path d="M12 7h-1L8 4H5a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-1M11 11h11m-4-4 4 4-4 4" />,
  link: <path d="M9 10l5-5a4 4 0 1 1 6 6l-3 3M15 14l-5 5a4 4 0 1 1-6-6l3-3M8 16l8-8" />,
  clip: <><rect x="2" y="5" width="14" height="14" rx="3" /><path d="M16 10l5-3q1-1 1 1v8q0 2-1 1l-5-3" /></>,
  frames: <>
    <rect x="6" y="3" width="16" height="13" rx="3" />
    <path d="M2 8v9a3 3 0 0 0 3 3h12M7 14l4-4 3 3 3-3 4 4" />
    <circle cx="16.5" cy="7" r="1.25" fill="currentColor" stroke="none" />
  </>,
  assistant: <>
    <path d="M4 17C-1 12 5 5 12 6c7 0 11 5 8 10-3 4-8 4-12 3l-5 2 2-4Z" strokeWidth="1.5" />
    <path d="M7 12q1.5 2.5 3 0m3 0q1.5 2.5 3 0M16 4l3-3h-3m5 4h2l-2 2h2" strokeWidth="1.5" />
  </>,
  panels: <><rect x="2.5" y="4" width="19" height="16" rx="3" /><path d="M12 4v16" /></>,
  sidebar: <><rect x="2.5" y="4" width="19" height="16" rx="3" /><path d="M6 9h5m-5 4h3m5-5h4v8h-4z" /></>,
  trash: <path d="M3 6h18M9 6V3h6v3M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13M10 10v7m4-7v7" />,
  edit: <path d="m4 15 11.5-11.5a2.8 2.8 0 0 1 4 4L8 19l-5 1 1-5Zm9-9 4 4" />,
  back: <path d="M20 12H4m7-7-7 7 7 7" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 6.5V12l3.5 2" /></>,
  results: <><rect x="3.5" y="3" width="17" height="18" rx="3" /><path d="m7 9 1.5 1.5 3-3M14 9h3M7 15h10" /></>,
  timeline: <path d="M4 5h16M4 12h16M4 19h11" />,
  history: <>
    <path d="M21.5 11.5a9.5 9.5 0 0 1-12.8 8.9L3 22l1.5-5a9.5 9.5 0 1 1 17-5.5Z" />
    <path d="M12 6.5v5l3 2" />
  </>,
  settings: <>
    <path d="M3 7h9m6 0h3M3 17h3m6 0h9" />
    <circle cx="15" cy="7" r="3" /><circle cx="9" cy="17" r="3" />
  </>,
  more: <g fill="currentColor" stroke="none">
    <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
  </g>,
  mic: <>
    <rect x="8" y="2" width="8" height="13" rx="4" />
    <path d="M4.5 10.5v.5a7.5 7.5 0 0 0 15 0v-.5M12 19v3" />
  </>,
  screen: <>
    <rect x="2" y="3.5" width="20" height="14" rx="3" />
    <path d="M12 18v3M8 21h8" />
  </>,
  folder: <path d="M2 7a3 3 0 0 1 3-3h4l3 3h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3ZM2 10h8" />,
  refresh: <path d="M3 10a9 9 0 0 1 17-2m0-5v5h-5m6 6a9 9 0 0 1-17 2m0 5v-5h5" />,
  file: <path d="M5 5a3 3 0 0 1 3-3h6l5 5v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3ZM14 2v5h5M9 12h6m-6 4h5" />,
  chevron: <path d="m6 9 6 6 6-6" strokeWidth="2.5" />,
  play: <path d="M6 5a1.5 1.5 0 0 1 2.25-1.3l12 7a1.5 1.5 0 0 1 0 2.6l-12 7A1.5 1.5 0 0 1 6 19Z" fill="currentColor" stroke="none" />,
  pause: <g fill="currentColor" stroke="none">
    <rect x="6" y="4" width="4" height="16" rx="1.5" />
    <rect x="14" y="4" width="4" height="16" rx="1.5" />
  </g>,
  stop: <rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" stroke="none" />,
  download: <path d="M12 3v12m-5-5 5 5 5-5M3 16v2a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-2" />,
  down: <path d="M12 4v16m-7-7 7 7 7-7" />,
  warning: <path d="M10.2 4a2 2 0 0 1 3.6 0l8 14a2 2 0 0 1-1.8 3H4a2 2 0 0 1-1.8-3ZM12 9v4m0 4v.1" />,
  check: <path d="m4 12 5 5L20 6" strokeWidth="2.5" />,
  close: <path d="m5.5 5.5 13 13m0-13-13 13" />,
  plus: <path d="M12 4v16M4 12h16" />,
  help: <>
    <circle cx="12" cy="12" r="10" />
    <path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3v.1" />
  </>,
};

export type IconName = keyof typeof artwork;

export function Icon({ name }: { name: IconName }) {
  return <svg className={"icon icon-" + name} width="18" height="18" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {artwork[name]}
  </svg>;
}
