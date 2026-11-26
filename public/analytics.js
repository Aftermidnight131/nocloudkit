// Indlæser Cloudflare Web Analytics (besked 031). Beaconen sender kun sidens adresse uden query og hash, men den hentes
// live fra Cloudflare og kan ændre sig. Derfor indlæses den kun, når adressen hverken har query (?…) eller hash (#…),
// så intet ud over stien nogensinde kan nå Cloudflare. Tokenet kommer fra data-token (SITE.analyticsToken).
// Automatiserede browsere (navigator.webdriver, fx testkørsler) tælles ikke med.
(function () {
  var me = document.currentScript;
  var token = me && me.getAttribute('data-token');
  if (!token || navigator.webdriver || location.search || location.hash) return;
  var s = document.createElement('script');
  s.type = 'module';
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: token }));
  document.head.appendChild(s);
})();
