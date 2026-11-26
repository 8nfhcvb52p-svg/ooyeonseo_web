/** Older embedded WebKit can render the page but lacks native modal dialogs. */
export function installDialogFallback(dialog: HTMLDialogElement) {
  if (typeof dialog.showModal === 'function' && typeof dialog.close === 'function') return
  let backdrop: HTMLDivElement | undefined, previousFocus: HTMLElement | null = null
  dialog.classList.add('dialog-fallback'); dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true')
  const focusable = () => [...dialog.querySelectorAll<HTMLElement>('input:not(:disabled), button:not(:disabled), a[href], [tabindex="0"]')].filter(element => !element.hidden)
  const keydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
    } else if (event.key === 'Tab') {
      const elements = focusable(), index = elements.indexOf(document.activeElement as HTMLElement)
      if (!elements.length) { event.preventDefault(); return }
      if (event.shiftKey && index <= 0) { event.preventDefault(); elements[elements.length - 1].focus() }
      else if (!event.shiftKey && (index < 0 || index === elements.length - 1)) { event.preventDefault(); elements[0].focus() }
    }
  }
  dialog.showModal = () => {
    if (dialog.hasAttribute('open')) return
    previousFocus = document.activeElement as HTMLElement
    backdrop = document.createElement('div'); backdrop.className = 'dialog-fallback-backdrop'
    dialog.before(backdrop); dialog.setAttribute('open', '')
    document.addEventListener('keydown', keydown, true)
    ;(dialog.querySelector<HTMLElement>('[autofocus]') ?? focusable()[0])?.focus()
  }
  dialog.close = (returnValue = '') => {
    if (!dialog.hasAttribute('open')) return
    dialog.returnValue = returnValue; dialog.removeAttribute('open')
    backdrop?.remove(); backdrop = undefined; document.removeEventListener('keydown', keydown, true)
    if (previousFocus?.isConnected) previousFocus.focus()
    dialog.dispatchEvent(new Event('close'))
  }
}
