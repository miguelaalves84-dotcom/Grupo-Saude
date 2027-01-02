/* Mapa da ficha da clínica (Google Maps), aberto dentro da ficha numa moldura.
   Arrasta-se o pino até à porta: a posição volta à ficha (cmLat/cmLng) e grava-se com «Guardar».
   O círculo mostra o raio do ponto. A chave vem do servidor (GS_GOOGLE_MAPS_KEY); sem chave, avisa. */
(() => {
  'use strict';
  const msg = document.getElementById('msg');
  const say = (t) => { msg.hidden = !t; msg.textContent = t || ''; };
  const p = new URLSearchParams(location.hash.slice(1));
  const num = (v) => { if (v == null || String(v).trim() === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
  const start = { lat: num(p.get('lat')), lng: num(p.get('lng')) };
  const radius = Math.max(20, Math.min(100, num(p.get('radius')) || 50));
  const address = String(p.get('address') || '').slice(0, 200);
  const send = (pos) => { try { parent.postMessage({ type: 'gs-clinic-map', lat: +pos.lat().toFixed(6), lng: +pos.lng().toFixed(6) }, location.origin); } catch (e) { /* sem ficha por trás */ } };

  function draw(center, known) {
    const map = new google.maps.Map(document.getElementById('map'), { center, zoom: known ? 19 : 17, mapTypeId: 'hybrid', streetViewControl: false, fullscreenControl: false, clickableIcons: false, gestureHandling: 'greedy' });
    const pin = new google.maps.Marker({ position: center, map, draggable: true, title: 'Porta da clínica' });
    const circle = new google.maps.Circle({ map, center, radius, strokeColor: '#2563eb', strokeWeight: 1, fillColor: '#2563eb', fillOpacity: 0.12, clickable: false });
    const move = (pos) => { pin.setPosition(pos); circle.setCenter(pos); send(pos); say('Pino movido. Volte à ficha e carregue em «Guardar».'); };
    pin.addListener('dragend', () => move(pin.getPosition()));
    map.addListener('click', (e) => move(e.latLng));
    say(known ? 'Arraste o pino até à porta da clínica (ou toque no sítio certo).' : 'Pino colocado pela morada. Arraste-o até à porta da clínica e carregue em «Guardar» na ficha.');
    if (!known) send(pin.getPosition());
  }

  window.gsClinicMapReady = () => {
    if (start.lat != null && start.lng != null) return draw(start, true);
    if (!address) return draw({ lat: 39.5, lng: -8.0 }, false);
    new google.maps.Geocoder().geocode({ address, region: 'pt' }, (r, status) => {
      if (status === 'OK' && r[0]) draw(r[0].geometry.location.toJSON(), false);
      else draw({ lat: 39.5, lng: -8.0 }, false);
    });
  };

  fetch('/api/v4-extensions?resource=maps-key', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : {}))
    .then((d) => {
      const key = String(d && d.key || '');
      if (!/^[A-Za-z0-9_-]{20,80}$/.test(key)) return say('Mapa por configurar: falta a chave do Google Maps (GS_GOOGLE_MAPS_KEY). Pode continuar a usar os outros botões.');
      const s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&callback=gsClinicMapReady&loading=async&language=pt-PT&region=PT';
      s.async = true;
      s.onerror = () => say('Não foi possível abrir o Google Maps. Tente mais tarde.');
      document.head.appendChild(s);
    })
    .catch(() => say('Não foi possível abrir o mapa. Tente mais tarde.'));
})();
