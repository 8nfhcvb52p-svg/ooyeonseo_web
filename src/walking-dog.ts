// An articulated SVG based on the supplied rainbow-haired dog reference.
export function walkingDog(id: string): string {
  return `
    <svg class="walking-dog" viewBox="0 0 680 680" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-hair" x1="13%" y1="12%" x2="88%" y2="85%">
          <stop offset="0" stop-color="#e967ac"/><stop offset=".27" stop-color="#f39b95"/>
          <stop offset=".48" stop-color="#ffe73d"/><stop offset=".63" stop-color="#bae344"/>
          <stop offset=".82" stop-color="#4ec3bd"/><stop offset="1" stop-color="#00aee3"/>
        </linearGradient>
      </defs>
      <g stroke="#29231f" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">
        <g data-pet-part="tail"><path d="M547 465C563 428 595 429 601 454C610 486 578 494 560 478" fill="#fff"/></g>
        <g data-leg="far-front"><path d="M348 510L325 583Q316 611 337 619Q362 628 374 596L393 535Z" fill="#d59a62"/></g>
        <g data-leg="far-back"><path d="M494 507L481 577Q474 605 497 609Q521 614 530 584L543 524Z" fill="#d59a62"/></g>
        <path d="M294 403C350 366 451 377 509 408C554 433 574 484 559 549Q555 577 531 580Q459 579 392 565L310 553Q270 521 294 403Z" fill="#e6ab6d"/>
        <g data-leg="near-front"><path d="M296 513Q294 549 281 581Q268 609 288 617Q311 628 327 594L339 565Q347 550 356 560L359 572" fill="#e6ab6d"/></g>
        <g data-leg="near-back"><path d="M503 527Q525 541 519 564L511 590Q503 613 524 619Q552 626 566 587Q580 548 561 512" fill="#e6ab6d"/></g>
        <g data-pet-part="head">
          <g data-pet-part="hair">
            <path d="M282 80C230 40 196 77 188 107C136 105 98 133 103 196C64 209 60 251 82 275C59 292 73 330 90 339C76 367 89 389 106 396C99 423 127 445 155 428C178 459 215 454 235 436C273 459 309 451 328 435C358 452 393 452 409 433C442 458 483 451 491 420C522 409 536 373 522 347C544 318 532 293 517 281C541 252 530 213 505 198C522 162 494 141 468 144C467 103 429 72 384 91C371 48 318 45 282 80Z" fill="url(#${id}-hair)"/>
          </g>
          <path d="M273 278Q301 294 329 275Q339 300 360 297Q356 319 379 333Q362 350 367 376L236 391Q237 366 218 353Q235 330 228 300Q255 304 273 278Z" fill="#e6ab6d"/>
          <g data-pet-part="eyes" fill="#29231f" stroke="none"><circle cx="257" cy="332" r="17"/><circle cx="335" cy="332" r="17"/></g>
          <g data-pet-part="brows" fill="none" stroke-width="8" opacity="0"><path d="m239 306 31 13m51 0 31-13"/></g>
          <g data-pet-part="cheeks" fill="#e98b7f" stroke="none" opacity="0"><ellipse cx="238" cy="370" rx="15" ry="9"/><ellipse cx="351" cy="370" rx="15" ry="9"/></g>
          <path d="M299 360C237 360 205 391 205 441C204 487 243 512 301 512C362 511 401 486 403 440C404 390 366 359 299 360Z" fill="#fff"/>
          <ellipse cx="270" cy="423" rx="26" ry="23" fill="#29231f" stroke="none"/>
          <g data-pet-part="smile" fill="none" stroke-width="10"><path d="M270 440C265 474 239 483 226 453M270 440C279 475 313 483 332 453"/></g>
          <g data-pet-part="frown" fill="none" stroke-width="10" opacity="0"><path d="M270 441v9m-29 22q30-27 60 0"/></g>
        </g>
        <g data-pet-part="anger-mark" stroke="#d58d7b" stroke-width="8" opacity="0"><path d="M467 154v15h-15m29-15v15h15m-29 29v-15h-15m29 15v-15h15"/></g>
      </g>
    </svg>
  `
}
