// The reference character's rainbow mane is the entire sphere surface.
// Its face stays separate so gaze and click-only winks can animate.
function star(x: number, y: number, radius: number, rotation = 0): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + i * Math.PI / 5
    const r = radius * (i % 2 === 0 ? 1 : .43)
    return (Math.cos(angle) * r).toFixed(2) + ',' + (Math.sin(angle) * r).toFixed(2)
  }).join(' ')
  return '<polygon points="' + points + '" fill="#fff" transform="translate(' + x + ' ' + y + ') rotate(' + rotation + ')"/>'
}

export function rainbowCharacter(id: string): string {
  const stars = [
    [92, 77, 54, -12], [277, 49, 62, 8], [484, 72, 64, -8], [687, 94, 59, 13],
    [29, 262, 65, 8], [199, 225, 64, -5], [390, 246, 67, 4], [596, 248, 67, -7], [773, 292, 66, 10],
    [89, 428, 64, -10], [264, 412, 61, 5], [510, 422, 61, -4], [685, 443, 67, 8],
    [14, 620, 68, 6], [165, 613, 63, -7], [598, 624, 66, 7], [774, 651, 70, -7],
    [300, 755, 65, 4], [498, 758, 65, -4],
  ].map(([x, y, radius, rotation]) => star(x!, y!, radius!, rotation!)).join('')

  return `
    <svg class="rainbow-character" viewBox="0 0 752 744" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-rainbow" x1="7%" y1="14%" x2="88%" y2="83%">
          <stop offset="0" stop-color="#e765ad"/>
          <stop offset=".22" stop-color="#ef8b9e"/>
          <stop offset=".43" stop-color="#ffd945"/>
          <stop offset=".54" stop-color="#f5ef20"/>
          <stop offset=".73" stop-color="#5cc6ad"/>
          <stop offset="1" stop-color="#00ace0"/>
        </linearGradient>
        <radialGradient id="${id}-volume" cx="33%" cy="25%" r="80%">
          <stop offset="0" stop-color="#fff" stop-opacity=".12"/>
          <stop offset=".55" stop-color="#fff" stop-opacity="0"/>
          <stop offset="1" stop-color="#1b4d71" stop-opacity=".2"/>
        </radialGradient>
      </defs>
      <g data-part="hair">
        <rect x="-90" y="-90" width="932" height="924" fill="url(#${id}-rainbow)"/>
        <g class="hair-stars">${stars}</g>
        <rect x="-90" y="-90" width="932" height="924" fill="url(#${id}-volume)"/>
      </g>
      <g transform="translate(0 -79)">
        <g data-part="artwork">
          <path d="M337 359Q372 386 409 363Q436 393 478 385Q469 427 497 460Q476 474 466 509L283 516Q272 487 256 469Q282 438 266 393Q312 392 337 359Z" fill="#e6a86c" stroke="#241c18" stroke-width="13" stroke-linejoin="round"/>
          <g data-part="cheeks" fill="#e98d82" opacity=".05"><ellipse cx="287" cy="481" rx="22" ry="10"/><ellipse cx="467" cy="480" rx="22" ry="10"/></g>
          <g data-part="eyes">
            <g data-eye="left" transform="translate(318 446)">
              <g data-open-eye="left"><circle r="25.5" fill="#241c18"/><g data-part="left-glint"><circle cx="-7" cy="-9" r="4.5" fill="#fff" opacity=".9"/><circle cx="8" cy="7" r="2" fill="#f4c99b" opacity=".4"/></g></g>
              <path data-closed-eye="left" d="M-22 4Q0-15 22 4" fill="none" stroke="#241c18" stroke-width="10" stroke-linecap="round" opacity="0"/>
            </g>
            <g data-eye="right" transform="translate(436 445)">
              <g data-open-eye="right"><circle r="25.5" fill="#241c18"/><g data-part="right-glint"><circle cx="-7" cy="-9" r="4.5" fill="#fff" opacity=".9"/><circle cx="8" cy="7" r="2" fill="#f4c99b" opacity=".4"/></g></g>
              <path data-closed-eye="right" d="M-22 4Q0-15 22 4" fill="none" stroke="#241c18" stroke-width="10" stroke-linecap="round" opacity="0"/>
            </g>
          </g>
          <g data-part="muzzle">
            <path d="M383 487C285 483 233 519 234 601C233 679 287 711 383 711C478 711 531 678 530 601C529 519 481 484 383 487Z" fill="#fff" stroke="#241c18" stroke-width="14"/>
            <ellipse cx="379" cy="560" rx="40" ry="31" fill="#241c18"/>
            <path d="M379 584v19" stroke="#241c18" stroke-width="12" stroke-linecap="round"/>
            <g data-mouth="smile" opacity="1"><path d="M379 596C374 647 327 668 299 624M379 596C385 647 435 668 463 624" fill="none" stroke="#241c18" stroke-width="13" stroke-linecap="round"/></g>
          </g>
        </g>
      </g>
    </svg>
  `
}
