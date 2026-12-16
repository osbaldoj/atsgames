// Layered fairways. All scenery is decorative, rendered once per mount.
export function landscape() {
  const trees = (positions: number[][]) =>
    positions
      .map(
        ([x, y, h]) =>
          '<use href="#g-pine" transform="translate(' +
          x +
          " " +
          y +
          ") scale(" +
          h / 100 +
          ')"/>',
      )
      .join("");
  return `<svg class="g-land" aria-hidden="true" viewBox="0 0 1200 450" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <linearGradient id="g-sky" x2="0" y2="1"><stop stop-color="var(--sky)"/><stop offset=".6" stop-color="var(--glow)"/></linearGradient>
 <linearGradient id="g-turf" x2=".1" y2="1"><stop stop-color="var(--grass)"/><stop offset="1" stop-color="var(--felt)"/></linearGradient>
 <radialGradient id="g-halo"><stop stop-color="#fff6ae" stop-opacity=".64"/><stop offset="1" stop-color="#fff6ae" stop-opacity="0"/></radialGradient>
 <path id="g-pine" d="M-3 0v-21l-21 3 14-24-10 3 14-24-7 3L0-100l13 40-7-3 14 24-10-3 14 24-21-3V0Z"/>
 </defs>
 <path fill="url(#g-sky)" d="M0 0h1200v450H0z"/>
 <circle cx="737" cy="153" r="173" fill="url(#g-halo)"/><circle cx="737" cy="153" r="51" fill="#fff2bd"/>
 <g fill="#fffbe0" opacity=".44" class="g-clouds"><path d="M184 131q63-6 87-20t57-3q19-41 80-9 29-1 68 21l70 11zM812 90l56-10q14-26 52-14 29-24 70 7l110 17zM618 174l43-11 115 11z"/></g>
 <path fill="var(--far)" d="M0 170l130-25 100 39 75-20 30 8 76-43 39 26 32-3 75 51 69-41 63 38 150-80 72 38 46-23 70 42 173-53v174H0z"/>
 <path fill="var(--mid)" d="M0 131Q241 141 466 229Q625 191 730 209Q916 173 1200 137V340H0z"/>
 <g fill="var(--mid)">${trees([
   [381, 216, 62],
   [400, 216, 45],
   [420, 216, 78],
   [450, 226, 46],
   [814, 204, 34],
   [834, 204, 55],
   [850, 204, 74],
   [880, 204, 44],
   [890, 207, 58],
 ])}</g>
 <path fill="#b3edeb" opacity=".54" d="M180 224h863v82H180z"/>
 <path fill="#fff8d6" d="M665 227h137l-92 3zm27 7h70l-55 3zm57 6h35l-72 3z"/>
 <path fill="var(--grass)" d="M0 185Q217 179 534 252Q739 269 914 220T1200 209v200H0z"/>
 <path fill="url(#g-turf)" d="M0 201q180-23 388 44T790 269Q992 201 1200 215v235H0z"/>
 <path fill="#e2f4a8" opacity=".47" d="M390 246q104-20 207-6t169 23q70 17-84 20t-160-8-132-29Z"/>
 <ellipse cx="574" cy="260" rx="14" ry="4" fill="#123e42"/><path d="M574 260V118" stroke="#153046" stroke-width="6"/><path d="M572 260V119" stroke="#fffde1" stroke-width="3"/><path d="M574 119q27-14 48-1t46-4l-17 24 17 14q-30 17-52 3t-42 1z" fill="#ed5545"/><path d="M574 119q27-14 48-1t46-4" stroke="#ffa87c" fill="none" stroke-width="4"/>
 <g fill="var(--felt)">${trees([
   [260, 283, 210],
   [324, 287, 124],
   [305, 287, 152],
   [355, 286, 94],
   [890, 303, 121],
   [927, 303, 191],
   [970, 290, 145],
   [1003, 300, 208],
   [33, 244, 190],
   [1089, 262, 130],
 ])}<path d="M0 221Q493 354 712 314T1200 220V450H0Z"/></g>
 <path d="M454 111q12-2 21 9q3-13 23-15M504 74q7-1 14 6q5-11 18-10" stroke="var(--mid)" fill="none" stroke-linecap="round" stroke-width="4"/>
 </svg>`;
}
