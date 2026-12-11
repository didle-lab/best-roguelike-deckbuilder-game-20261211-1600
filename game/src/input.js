// Clicks and keys become calls into main.js's handlers. One listener on the page root: the
// data-action attribute of whatever was clicked says what happened.

export function createInput(root, handlers) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const idx = target.dataset.idx === undefined ? 0 : Number(target.dataset.idx);
    if (handlers[action]) handlers[action](idx);
  });

  window.addEventListener('keydown', (event) => {
    // A focused button already handles its own Enter/Space; acting twice would double-fire.
    if (event.target && event.target.tagName === 'BUTTON') return;
    if (event.key === ' ' || event.key === 'Enter') {
      if (handlers.primary) {
        event.preventDefault();
        handlers.primary();
      }
    } else if (event.key === 'Escape' && handlers.escape) {
      handlers.escape();
    }
  });
}