const PREVIEW_DISTANCE = 24;
const COMMIT_DISTANCE = 110;
const FLICK_SPEED = 0.6;

export function enableSwipe(element, { canSwipe, onPreview, onCommit }) {
  let drag = null;

  element.addEventListener('pointerdown', event => {
    if (!canSwipe() || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, time: event.timeStamp };
    element.setPointerCapture(event.pointerId);
    element.classList.add('dragging');
  });

  element.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const offset = event.clientX - drag.x;
    moveTo(offset);
    onPreview(Math.abs(offset) > PREVIEW_DISTANCE ? directionOf(offset) : null);
  });

  element.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    const offset = event.clientX - drag.x;
    const speed = Math.abs(offset) / Math.max(1, event.timeStamp - drag.time);
    const isCommitted = Math.abs(offset) > COMMIT_DISTANCE || (speed > FLICK_SPEED && Math.abs(offset) > PREVIEW_DISTANCE);
    release();
    if (isCommitted) onCommit(directionOf(offset), offset);
    else cancel();
  });

  element.addEventListener('pointercancel', event => {
    if (event.pointerId !== drag?.id) return;
    release();
    cancel();
  });

  function moveTo(offset) {
    element.style.setProperty('--drag', `${offset}px`);
    element.style.setProperty('--tilt', `${Math.max(-14, Math.min(14, offset / 16))}deg`);
  }

  function release() {
    drag = null;
    element.classList.remove('dragging');
  }

  function cancel() {
    moveTo(0);
    onPreview(null);
  }
}

function directionOf(offset) {
  return offset < 0 ? 'left' : 'right';
}
