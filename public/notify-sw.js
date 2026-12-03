// Loaded by the service worker: opens Dayline when a reminder is clicked.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.path) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows[0];
      if (!open) return self.clients.openWindow(path);
      return open.focus().then((w) => (w && w.navigate ? w.navigate(path) : undefined));
    })
  );
});
