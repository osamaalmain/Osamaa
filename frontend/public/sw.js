const CACHE_NAME = 'debt-crusher-v1.0.0';
const urlsToCache = [
  '/',
  '/static/js/bundle.js',
  '/static/css/main.css', 
  '/manifest.json',
  'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;900&display=swap'
];

// Install event
self.addEventListener('install', event => {
  console.log('🔥 Service Worker: Installing Debt Crusher...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('📦 Service Worker: Caching files');
        return cache.addAll(urlsToCache);
      })
      .then(() => {
        console.log('✅ Service Worker: Installation complete');
        return self.skipWaiting();
      })
  );
});

// Activate event
self.addEventListener('activate', event => {
  console.log('⚡ Service Worker: Activating...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('🗑️ Service Worker: Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('✅ Service Worker: Activation complete');
      return self.clients.claim();
    })
  );
});

// Fetch event - Cache-first strategy for assets, Network-first for API
self.addEventListener('fetch', event => {
  const request = event.request;
  
  // Handle API requests - Network first
  if (request.url.includes('/api/')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Clone the response as it can only be consumed once
          const responseClone = response.clone();
          
          // Only cache successful responses
          if (response.status === 200) {
            caches.open(CACHE_NAME).then(cache => {
              cache.put(request, responseClone);
            });
          }
          
          return response;
        })
        .catch(() => {
          // If network fails, try to get from cache
          return caches.match(request);
        })
    );
  }
  // Handle static assets - Cache first
  else {
    event.respondWith(
      caches.match(request)
        .then(response => {
          // Return cached version if available
          if (response) {
            return response;
          }
          
          // Otherwise fetch from network
          return fetch(request).then(response => {
            // Don't cache if not a valid response
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            
            // Clone the response
            const responseToCache = response.clone();
            
            caches.open(CACHE_NAME).then(cache => {
              cache.put(request, responseToCache);
            });
            
            return response;
          });
        })
    );
  }
});

// Background sync for offline debt creation
self.addEventListener('sync', event => {
  if (event.tag === 'debt-sync') {
    console.log('🔄 Service Worker: Syncing offline debts...');
    event.waitUntil(syncOfflineDebts());
  }
});

// Push notifications
self.addEventListener('push', event => {
  console.log('🔔 Service Worker: Received push notification');
  
  const options = {
    body: event.data ? event.data.text() : 'تذكير جهادي: حان وقت الحساب! ⚔️',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: 'debt-reminder',
    requireInteraction: true,
    actions: [
      {
        action: 'view',
        title: 'عرض الديون'
      },
      {
        action: 'dismiss', 
        title: 'تجاهل'
      }
    ],
    data: {
      url: '/'
    }
  };
  
  event.waitUntil(
    self.registration.showNotification('قاهر الديون 🔥', options)
  );
});

// Notification click
self.addEventListener('notificationclick', event => {
  console.log('👆 Service Worker: Notification clicked');
  
  event.notification.close();
  
  if (event.action === 'view') {
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});

// Sync offline debts function
async function syncOfflineDebts() {
  try {
    const cache = await caches.open(CACHE_NAME);
    const offlineRequests = await cache.keys();
    
    for (const request of offlineRequests) {
      if (request.url.includes('/api/debts') && request.method === 'POST') {
        try {
          const response = await fetch(request);
          if (response.ok) {
            await cache.delete(request);
            console.log('✅ Synced offline debt:', request.url);
          }
        } catch (error) {
          console.log('❌ Failed to sync:', error);
        }
      }
    }
  } catch (error) {
    console.log('❌ Background sync failed:', error);
  }
}

// Install prompt handling
let deferredPrompt;

self.addEventListener('beforeinstallprompt', event => {
  console.log('📱 Service Worker: Install prompt available');
  event.preventDefault();
  deferredPrompt = event;
  
  // Notify the main thread
  self.clients.matchAll().then(clients => {
    clients.forEach(client => {
      client.postMessage({
        type: 'INSTALL_PROMPT_AVAILABLE'
      });
    });
  });
});

console.log('🔥 Service Worker: قاهر الديون - جهاد المحاسبة loaded successfully!');