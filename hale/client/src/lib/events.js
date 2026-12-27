// A tiny event bus: after any change (a new workout, a glass of water...) the
// app announces it, and every screen showing data reloads what it needs.
const EVENT = "hale:data-changed";

export function emitDataChanged() {
  window.dispatchEvent(new Event(EVENT));
}

export function onDataChanged(callback) {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}

// Separate signal for the notification bell (e.g. a reminder was just recorded).
const NOTIFY_EVENT = "hale:notifications-changed";
export const emitNotificationsChanged = () => window.dispatchEvent(new Event(NOTIFY_EVENT));
export function onNotificationsChanged(callback) {
  window.addEventListener(NOTIFY_EVENT, callback);
  return () => window.removeEventListener(NOTIFY_EVENT, callback);
}
