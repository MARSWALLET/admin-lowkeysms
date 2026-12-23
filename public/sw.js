/* LowkeySMS Admin PWA Service Worker — Installability + Web Push Notifications */

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

// Required for Chrome/Edge PWA installability
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    event.respondWith(fetch(event.request));
});

self.addEventListener('push', function (event) {
    let payload = {};
    if (event.data) {
        try {
            payload = event.data.json();
        } catch {
            payload = { body: event.data.text() };
        }
    }

    const title = payload.title || 'LowkeySMS Admin Alert';
    const options = {
        body: payload.body || 'You have a new admin notification.',
        icon: payload.icon || '/logo.png',
        badge: '/logo.png',
        vibrate: [200, 100, 200],
        data: {
            url: payload.url || '/admin-ai',
        },
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    const targetUrl = (event.notification.data && event.notification.data.url) || '/admin-ai';
    event.waitUntil((async () => {
        const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of allClients) {
            if (client.url && 'focus' in client) {
                await client.focus();
                if ('navigate' in client && targetUrl) {
                    try { await client.navigate(targetUrl); } catch { /* ignore */ }
                }
                return;
            }
        }
        await self.clients.openWindow(targetUrl);
    })());
});
