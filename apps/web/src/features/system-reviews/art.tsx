export function Star({ filled = true, size = 20 }: { filled?: boolean; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" fill={filled ? "#ffbe32" : "#f4f6f5"} stroke={filled ? "#d78309" : "#97aaa5"} strokeWidth="1.5" strokeLinejoin="round">
      <path d="M14.4 3.7Q16 .5 17.6 3.7l3.3 6.8 7.4 1q3.6.6 1 3.1L24 19.8l1.3 7.4q.6 3.6-2.6 1.9L16 25.6l-6.7 3.5q-3.2 1.7-2.6-1.9L8 19.8l-5.3-5.2q-2.6-2.5 1-3.1l7.4-1Z" />
    </svg>
  );
}

export function Kitten() {
  return (
    <svg aria-hidden="true" width="76" height="62" viewBox="0 0 76 62" fill="none" stroke="#713d29" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path fill="#ffb451" d="M10 24Q6-6 17 4L29 13Q38 11 47 13L59 4Q70-6 66 24C83 53 53 56 38 56S-7 53 10 24Z"/>
      <path fill="#ff9181" stroke="none" d="M14 20 14 8 24 15ZM62 20 62 8 52 15Z"/>
      <path stroke="#d97129" strokeWidth="3.5" d="m31 15 1 4m6-4v6m7-6-1 4"/>
      <path fill="#fff4db" stroke="none" d="M13 42Q16 36 26 38C33 38 31 29 38 29S43 38 50 38Q60 36 63 42C61 58 15 58 13 42Z"/>
      <path d="M23 30v3m30-3v3" strokeWidth="4"/>
      <path stroke="#fa8270" strokeWidth="4" d="M16 37h4m36 0h4"/>
      <path d="M32 39q3 4 6-1 3 5 6 1m-7-4h2l-1 1Z"/>
      <path d="M11 33 3 31m8 7-9 2m63-7 8-2m-8 7 9 2"/>
      <g fill="#fff4db">
        <rect x="12" y="46" width="18" height="13" rx="6.5"/>
        <rect x="46" y="46" width="18" height="13" rx="6.5"/>
      </g>
      <path strokeWidth="1.4" d="M18 58v-3m6 3v-3m28 3v-3m6 3v-3"/>
    </svg>
  );
}
