/* Responsive destination discovery. Real land geometry, user-controlled movement, no animation loop. */
(() => {
  const section = document.querySelector('#dest');
  if (!section) return;
  const destinations = __GLOBE_DESTINATIONS__;
  let initialized = false;
  const loadScript = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src; script.onload = resolve; script.onerror = reject;
    document.head.append(script);
  });
  async function init() {
    if (initialized) return;
    initialized = true;
    try {
      await loadScript('assets/globe/d3-array.min.js');
      await loadScript('assets/globe/d3-geo.min.js');
      const response = await fetch('assets/globe/land.json');
      if (!response.ok) throw Error('Globe unavailable');
      const land = await response.json();
      const root = document.createElement('div');
      root.className = 'destination-globe';
      root.innerHTML = `<div class="destination-globe__stage">
        <svg class="destination-globe__map" viewBox="0 0 320 260" role="img" aria-label="Map of tour destinations. The same destinations are listed as links.">
          <circle cx="160" cy="130" r="120" fill="#dceee2"/>
          <path class="globe-grid" fill="none" stroke="#bed7c8" stroke-width="0.65"/>
          <path class="globe-land" fill="#76a58a" stroke="#eef7ef" stroke-width="0.45"/>
          <g class="globe-pins"></g>
        </svg><span class="destination-globe__label" aria-hidden="true" hidden></span>
      </div><p class="destination-globe__hint">Drag to rotate · Tap a pin to view tours</p>`;
      const svg = root.querySelector('svg');
      const label = root.querySelector('.destination-globe__label');
      const projection = d3.geoOrthographic().scale(120).translate([160, 130]).clipAngle(90).rotate([-90, -20]);
      const path = d3.geoPath(projection);
      const grid = d3.geoGraticule10();
      let selected = -1;
      let drag = null;
      let frame = 0;
      let visiblePoints = [];
      function render() {
        frame = 0;
        root.querySelector('.globe-land').setAttribute('d', path(land));
        root.querySelector('.globe-grid').setAttribute('d', path(grid));
        const centre = projection.invert([160,130]);
        visiblePoints = destinations.map((d, index) => ({...d, index, point:projection(d.coordinates)})).filter(d => d3.geoDistance(d.coordinates, centre) < Math.PI / 2 - .04);
        root.querySelector('.globe-pins').innerHTML = visiblePoints.map(d => `<circle cx="${d.point[0]}" cy="${d.point[1]}" r="${d.index === selected ? 6 : 3.5}" fill="${d.index === selected ? '#103f35' : '#f8fbf8'}" stroke="#103f35" stroke-width="1.4"/>`).join('');
        const current = visiblePoints.find(d => d.index === selected);
        label.hidden = !current;
        if (current) { label.textContent = current.name; label.style.left = (current.point[0] / 320 * 100) + '%'; label.style.top = (current.point[1] / 260 * 100) + '%'; }
      }
      function nearestPin(event) {
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
        let nearest = null;
        let distance = 12;
        for (const pin of visiblePoints) {
          const offset = Math.hypot(pin.point[0] - point.x, pin.point[1] - point.y);
          if (offset < distance) { nearest = pin; distance = offset; }
        }
        return nearest;
      }
      function highlight(index) {
        if (selected === index) return;
        selected = index;
        render();
      }
      svg.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        drag = {x:e.clientX, y:e.clientY, rotation:projection.rotate(), moved:false};
        svg.setPointerCapture(e.pointerId);
      });
      svg.addEventListener('pointermove', e => {
        if (!drag) {
          if (e.pointerType === 'mouse') highlight(nearestPin(e)?.index ?? -1);
          return;
        }
        const dx = e.clientX - drag.x;
        if (Math.hypot(dx, e.clientY - drag.y) > 5) drag.moved = true;
        if (!drag.moved) return;
        projection.rotate([drag.rotation[0] + dx * .6, drag.rotation[1]]);
        if (!frame) frame = requestAnimationFrame(render);
      });
      svg.addEventListener('pointerup', e => {
        if (!drag) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 5) {
          const pin = nearestPin(e);
          if (pin) location.assign(pin.page);
        }
        drag = null;
      });
      svg.addEventListener('pointercancel', () => { drag = null; });
      svg.addEventListener('pointerleave', () => { if (!drag) highlight(-1); });
      const directory = section.querySelector('.destination-directory');
      directory.prepend(root);
      for (const link of directory.querySelectorAll('.destination-directory__links a')) {
        const index = destinations.findIndex(d => d.page === link.getAttribute('href'));
        const pointToLink = () => {
          const [lng, lat] = destinations[index].coordinates;
          projection.rotate([-lng, -lat]);
          selected = index;
          render();
        };
        link.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pointToLink(); });
        link.addEventListener('focus', pointToLink);
      }
      render();
      section.classList.add('has-globe');
    } catch (error) {
      // Preserve the fully linked original directory when map assets are unavailable.
      initialized = false;
    }
  }
  window.senyumGlobeReady = init();
})();
