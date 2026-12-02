(() => {
  const closeActiveOverlay = () => {
    const open = [...document.querySelectorAll('.nav-modal.open, #modal.open, #voucherPreview.open')];
    if (!open.length) return false;
    open.sort((a, b) => {
      const za = Number.parseInt(getComputedStyle(a).zIndex, 10) || 0;
      const zb = Number.parseInt(getComputedStyle(b).zIndex, 10) || 0;
      if (za !== zb) return za - zb;
      return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    const active = open.at(-1);
    if (active.id === 'modal' && typeof window.closePreview === 'function') window.closePreview();
    else if (active.id === 'voucherPreview' && typeof window.closeVoucherPreview === 'function') window.closeVoucherPreview();
    else if (typeof window.closeNavModal === 'function') window.closeNavModal(active.id);
    else active.classList.remove('open');
    return true;
  };

  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (closeActiveOverlay()) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
})();
