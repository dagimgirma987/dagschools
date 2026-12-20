self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate")
    e.respondWith(
      fetch(e.request).catch(
        () =>
          new Response(
            '<meta name="viewport" content="width=device-width"><body style="background:#080f20;color:white;text-align:center;padding:20vh 5%;font-family:sans-serif"><h1 style="color:#ffd125">DagSchools</h1>You’re offline. Your session is still on this device.<p><button onclick="location.reload()">Reconnect</button><script>ononline=()=>location.reload()</script>',
            { headers: { "Content-Type": "text/html; charset=utf-8" } },
          ),
      ),
    );
});
