const CACHE_NAME='melati-mas-kunjungan-v52-installable-crm';
const APP_SHELL=['./install.html','./assets/icon-192.png','./assets/icon-512.png','./assets/apple-touch-icon.png','./crm-mobile.css?v=mobile-20261202','./crm-mobile.js?v=mobile-20261202','./','./index.html','./manifest.json','./icon-192.svg','./assets/melati-mas-logo.webp','./icon-512.svg','./dashboard-kavio-bright.css','./crm-v2.css?v=colors-20261201','./crm-appearance.css?v=colors-20261201','./crm-appearance.js?v=settings-dark-20261201','./crm-premium-dark.css?v=totals-20261201','./crm-v2.js?v=delete-20261202','./crm-journey.js?v=delete-20261202','./crm-analytics.js?v=totals-20261201','./crm-unified.js?v=totals-20261201','./crm-meta.js?v=audit2-20261201','./crm-inbox.js?v=compact-20261201','./crm-social-origin.js?v=comments-20261201','./crm-comments.js?v=audit2-20261201','./crm-accessibility.js?v=audit2-20261201','./config/social-accounts.json','./auth-enhancements.js?v=brand-20261201','./crm-phone.js?v=audit2-20261201','./role-enhancements.js?v=totals-20261201','./login-stability.js','./navigation-fix.js','./role-session-fix.js?v=totals-20261201','./user-management-revive.js','./session-clean-logout.js','./master-data-admin.js?v=settings-dark-20261201','./inactive-account-guard.js?v=audit2-20261201','./visit-save-stability.js','./delete-guard.js','./pie3d-dashboard-v23.js?v=totals-20261201'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(APP_SHELL)));self.skipWaiting();});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('melati-mas-kunjungan-')&&k!==CACHE_NAME).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 // Never cache authenticated API responses or third-party requests.
 if(r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/')||u.pathname.endsWith('/sw.js'))return;
 // OAuth/reset parameters must never become persistent cache keys.
 if(['code','token_hash','access_token','refresh_token','state'].some(key=>u.searchParams.has(key)))return;
 const isShell=r.mode==='navigate'||APP_SHELL.some(p=>p!=='./'&&new URL(p,self.registration.scope).pathname===u.pathname);
 if(!isShell)return;
 event.respondWith(fetch(r).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(c=>c.put(r,copy));}return response;}).catch(async()=>{const cached=await caches.match(r);if(cached)return cached;if(r.mode==='navigate')return (await caches.match('./index.html'))||Response.error();return Response.error();}));
});
