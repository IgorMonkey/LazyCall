const artwork = {
  history: <>
    <path fill="currentColor" fillRule="evenodd" d="M5.2 16.4C1.4 12.2 6.4 5.2 13.1 4.1C16.6 3.5 20.7 5.3 20.5 9.3C20.3 15.1 14.6 19.1 9.1 18.1C8 18 5.3 19.6 4.6 20L5.5 17.6Q5.8 17 5.2 16.4ZM12.4 1.8C4.8 3.4 -1 11.6 3.1 17L1.7 20.9C1.1 22.8 2.4 23.6 4.2 22.9L9.1 20.6C15.2 21.2 22 17.4 23 10.9C23.7 4.3 19.2 .5 12.4 1.8Z" />
    <path fill="currentColor" fillRule="evenodd" d="M11.5 7.3C11.9 6.2 13.7 6.1 13.5 7.8L12.9 11L16.1 12.9C17.3 13.9 16.3 15.3 15 14.9L10.9 13Q10.1 12.5 10.4 11.5Z" />
  </>,
  settings: <>
    <path fill="currentColor" fillRule="evenodd" d="M2.6 7.5C3.5 6.7 6.8 6.6 11.6 6.1C12.8 1.4 18.9 .1 19.6 5.1C23.3 4.2 23.7 7 19.5 7.2C18 12.1 11.6 12.7 11.3 8.4L3.8 9.8C2.1 10.1 1.7 8.1 2.6 7.5ZM14 7.3C14 9.9 17.6 7.8 17.2 5.4C17 3.2 13.9 4.7 14 7.3Z" />
    <path fill="currentColor" fillRule="evenodd" d="M1.6 17.1Q2 16.5 4.2 16.4C5.7 11.5 11.3 10.7 12.2 15C15.9 14.7 21.7 13.7 22 15.1C22.3 16.6 16.9 16.5 12 17.4C10.7 22.8 4.3 23.4 4 18.7C.7 19.5 .4 17.9 1.6 17.1ZM6.6 18C6.5 21.1 10.4 18.7 9.9 15.6C9.3 13.5 6.7 15.7 6.6 18Z" />
  </>,
  more: <path fill="currentColor" fillRule="evenodd" d="M2.1 12.7C2.2 10.5 5.9 8.8 6.4 11.3C7.2 14.6 2 15.7 2.1 12.7ZM9.7 12.5C10 10 13.7 8.9 14.1 11.7C14.3 14.2 9.4 15.9 9.7 12.5ZM17.6 12.3C18 10.4 21.3 8.4 21.9 11.5C22.1 14.3 16.6 15.7 17.6 12.3Z" />,
  mic: <>
    <path fill="currentColor" fillRule="evenodd" d="M14.4 1C10.5 .9 8.1 6.1 8 10.1C7.6 16.8 15.6 16.5 17 10.5C18.2 5.2 18.3 1.4 14.4 1ZM14 3.6C16.6 3.4 15 11.7 12.6 12.2C8.4 13.3 11.4 3.8 14 3.6Z" />
    <path fill="currentColor" fillRule="evenodd" d="M4 10Q5 8.5 5.9 10.1C6.5 18.1 15.4 19 18.9 10.6Q20.3 8.1 21 10.8C19.5 16.7 14.5 18.5 12.2 18.8L11.8 21.8C11.3 23.8 9.2 23.2 9.3 22L9.9 18.8Q3.1 17 4 10Z" />
  </>,
  screen: <path fill="currentColor" fillRule="evenodd" d="M5.2 3.9C9.4 3.2 17.1 2.4 20.7 3.3Q23.8 4 23 8.3L22 14.5Q21.7 17.3 18.3 17.5L12.9 17.8L12.3 20.1C17 19.8 17.8 22 14.9 22.2L7.4 22.5C5.7 22.5 5.5 20.6 7.3 20.4L10 20.2L10.3 17.8Q.2 19.1 1.1 13.8L2 7.6Q2.2 4.1 5.2 3.9ZM5.7 6.1C4 6.2 4.3 8.2 3.7 12.6Q2.9 16.4 8.2 15.7L17.6 15.3C19.4 15.2 19.6 15 20.1 11.1Q21.6 4.4 18.9 5Q12.4 5.1 5.7 6.1Z" />,
  folder: <path fill="currentColor" fillRule="evenodd" d="M3 5C4 2.2 8.9 2.6 10.8 3.1Q12 3.4 13.6 5.9C16.2 5.9 20.4 5 22.1 6.6C24.1 8.4 21.9 15.7 21.1 18.1C19.7 21.8 5.2 21.7 2.9 20.5Q.5 19.5 1.1 15.7ZM4.3 9.1L11 8.9C12.8 9 12.2 10.5 10.9 10.8L4 11.5C2.5 19.4 2 19.2 10.4 18.8C19.9 18.3 18.5 19.4 20.4 10.1Q20.9 7.5 18.3 7.9L13.2 8.1Q12 8.3 10.6 6.1C9.9 4.8 8.4 5.1 6.6 5.3Q4.7 5.4 4.3 9.1Z" />,
  refresh: <path fill="currentColor" fillRule="evenodd" d="M1.9 9.1C5.9 2.3 15.7 .1 19.5 6L20.4 3.2Q21 1.4 22.4 2.9L21.3 9.3C21 10.6 15.6 10.1 14.8 9.8Q13.6 8.5 15 7.9L18 7.7C14 2.9 7.7 5.2 3.8 10.4C2.7 11.8 1.1 10.4 1.9 9.1ZM22.1 14.9C18.1 21.7 8.3 23.9 4.5 18L3.6 20.8Q3 22.6 1.6 21.1L2.7 14.7C3 13.4 8.4 13.9 9.2 14.2Q10.4 15.5 9 16.1L6 16.3C10 21.1 16.3 18.8 20.2 13.6C21.3 12.2 22.9 13.6 22.1 14.9Z" />,
  file: <>
    <path fill="currentColor" fillRule="evenodd" d="M5 5Q5.3 2 8.2 1.9L15.5 1.4C17.9 1.2 21.8 6.8 21.6 8.2L20 18Q19.6 21.5 16.1 21.9C4.8 23.3 1.7 22.8 2.7 17.8ZM8.1 4.1C6.7 4.2 6.6 10.9 5.1 17.3Q4.4 20.7 7 20.4L15.5 19.8Q17.6 19.6 17.8 18L19.3 8.4Q16.4 3.4 15 3.6Z" />
    <path d="M9.3 10.5L15 10M8.2 15Q10 14.5 12.5 14.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </>,
  chevron: <path fill="currentColor" fillRule="evenodd" d="M3.3 9.3C2.5 7.3 4.6 6.1 6 7.8L10.7 13Q18.8 5.7 20.2 6.9C21.6 7.7 20.5 9.4 19.3 10.3L11.7 17.1Q10.4 18.2 9.1 16.8Z" />,
  play: <path fill="currentColor" fillRule="evenodd" d="M7.5 4Q8 1.6 10.7 3C14 5.3 19.1 8.2 21.1 10.3Q22.9 12.1 20.1 13.7L6.7 21.2Q3.8 22.5 4.5 18.9Z" />,
  pause: <path fill="currentColor" fillRule="evenodd" d="M7.3 5C7.8 2.5 11 2.8 10.9 5.7L8.7 18.9C8.4 21.3 4.7 21.6 4.8 18.5ZM16.2 5.7C16.9 2.4 20 2.7 19.6 5.4L17 19.3C16.8 21.4 13.2 21.9 13.4 18.6Z" />,
  stop: <path fill="currentColor" fillRule="evenodd" d="M5.4 6Q5.6 3.6 9.1 3.5L17.7 3Q22 2.9 21.1 7.6L19.3 17.6Q19.1 20.1 15.6 20.4L6.2 21Q2.1 21.2 3 16.9Z" />,
  download: <>
    <path fill="currentColor" fillRule="evenodd" d="M12.9 3.1C13.3 1.1 15.5 1.4 15.3 3.3L13.5 12.1L17.5 9Q20.1 8.1 18.8 10.6L12.4 16.1C11 17.2 8.6 13.6 6.9 10.7Q6.6 8.4 8.7 9.7L11 12.5Z" />
    <path d="M3.3 16.2Q1.5 22.1 7 21.3L16.3 20.7Q20.2 20.7 20.9 15.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </>,
  down: <path fill="currentColor" fillRule="evenodd" d="M12.5 3.6C13 1.8 15.2 1.6 15.1 3.8L12.7 16.8L18.6 11.9C20.8 10.6 21.5 12.3 20 13.7L11.7 21Q10.4 22.2 8.9 20.3L4.1 13.3Q3.7 10.8 5.9 12.2L10.1 17Z" />,
  warning: <path d="M12.3 4.2Q14.6 .8 16 4.8L21.8 18Q22.5 20.8 18.6 20.5L3.8 21Q.3 21.1 2.6 17.8ZM13.4 9L12.2 13.2M11.5 16.8H11.7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  check: <path fill="currentColor" fillRule="evenodd" d="M2.9 12.5Q2.5 10.2 5.1 11.1L9 15.7C11.2 12.8 17.7 6.4 20.7 5.5Q23.2 5.6 21.4 7.5Q14.7 12.9 10.1 18.9C8.2 21 4.8 15.3 2.9 12.5Z" />,
  close: <path fill="currentColor" fillRule="evenodd" d="M5.8 6.4Q5.5 3.8 8 5.1L12.6 10.3L18.7 5.4Q21.4 4.6 20.1 7L14.2 12L18.9 17.9C19.5 19.7 17.9 20.2 16.6 19L12.2 13.7L5.5 19.1C3.9 20.3 2.6 18.6 4.4 17L10.7 11.9Z" />,
  plus: <path fill="currentColor" fillRule="evenodd" d="M12.1 4Q13.2 2 14.5 3.8L13.4 10.7L20.2 10.1Q22.4 11.3 20 12.4L13 13.1L11.7 19.7Q10.8 22.2 9.4 20.5L10.4 13.3L3.5 14C1.4 13.7 1.6 12 3.3 11.6L10.9 10.8Z" />,
  help: <path d="M17 3.2C11.1 -.2 2.6 6.6 2.4 13.6C2.1 22.1 11.6 23.6 17.5 18.6C22 14.8 23.5 6.5 17 3.2M10.1 9C11 6.8 15.9 6.2 15.2 9.8C14.8 12.2 11.6 11.9 11.4 13.6M10.6 17.2L10.9 17.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
};

export type IconName = keyof typeof artwork;

export function Icon({ name }: { name: IconName }) {
  return <svg className={"icon icon-" + name} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">{artwork[name]}</svg>;
}
