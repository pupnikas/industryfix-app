/* =========================================================
   IndustryFix – app logic
   1. Navigation between the 4 screens
   2. Service details sheet ("Learn More →")
   3. Support request form (validation + simulated submit)
   4. Leaflet + OpenStreetMap map
   ========================================================= */

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- 0. Adapt sizes to the phone's screen (no scrolling) ----------
   The Figma design is 402 x 874. We pick the largest factor at which that
   design still fits this screen, and set the root font-size from it.
   All sizes in style.css are in rem, so everything scales together,
   while the width stays fluid on any phone model. */
function fitToWindow() {
  const w = window.innerWidth, h = window.innerHeight;
  const factor = Math.max(0.6, Math.min(w / 402, h / 874, 1.25));
  document.documentElement.style.fontSize = (10 * factor) + 'px';
}
fitToWindow();
window.addEventListener('resize', () => {
  fitToWindow();
  if (typeof map !== 'undefined' && map) map.invalidateSize();
});

/* ---------- 1. Navigation ---------- */
let map = null;            // created the first time the map screen opens
let selectedServicePoint = '';

let currentScreen = 'home';

function showScreen(id) {
  // Leaving the request screen without submitting: clear the whole form
  if (currentScreen === 'request' && id !== 'request') {
    resetForm();
  }
  currentScreen = id;

  $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.goto === id));
  const screen = document.getElementById(id);
  if (screen) screen.scrollTop = 0;

  if (id === 'map') initMap();
  if (id === 'request') updateServicePointNote();
  closeMenu();
}

document.addEventListener('click', e => {
  const target = e.target.closest('[data-goto]');
  if (target) showScreen(target.dataset.goto);
});

/* ---------- 2. Service details sheet ---------- */
const SERVICES = {
  preventive: {
    name: 'Preventive Maintenance',
    formValue: 'Preventive Maintenance',
    involvesTitle: 'What does this service involve?',
    involves: [
      'Regular checks on the condition of the equipment.',
      'Inspection of mechanical and electrical components.',
      'Identification of worn parts.',
      'Cleaning and maintenance of the equipment.',
      'Prevention of potential faults.'
    ],
    why: 'Regular maintenance helps to reduce the likelihood of unexpected breakdowns, extend the service life of equipment and ensure a smooth production process.'
  },
  repairs: {
    name: 'Equipment Repairs',
    formValue: 'Equipment Repair',
    involvesTitle: 'What does this service include?',
    involves: [
      'Repair of mechanical faults.',
      'Repair of electrical components.',
      'Replacement of faulty parts.',
      'Restoration of equipment to working order.',
      'Inspection of repair work.'
    ],
    why: 'Timely repairs help to restore equipment to working order more quickly, minimise production downtime and prevent more serious technical problems.'
  },
  diagnostics: {
    name: 'Technical Diagnostics',
    formValue: 'Technical Diagnostics',
    involvesTitle: 'What does this service involve?',
    involves: [
      'Analysis of equipment performance.',
      'Identification of technical faults.',
      'Inspection of electronic and mechanical systems.',
      'Analysis of possible causes of faults.',
      'Recommendations regarding repairs or maintenance.'
    ],
    why: 'Diagnostics help to identify the cause of the problem more accurately, avoid unnecessary repair work and choose the most appropriate solution.'
  }
};

let currentService = null;

function openDetail(key) {
  const s = SERVICES[key];
  currentService = key;
  $('#detail-title').textContent = s.name;
  $('#detail-involves-title').textContent = s.involvesTitle;
  $('#detail-list').innerHTML = s.involves.map(item => `<li>${item}</li>`).join('');
  $('#detail-why').textContent = s.why;
  $('#detail-overlay').hidden = false;
}
function closeDetail() { $('#detail-overlay').hidden = true; }

$$('.learn-more').forEach(btn => btn.addEventListener('click', () => openDetail(btn.dataset.service)));
$('#detail-close').addEventListener('click', closeDetail);
$('#detail-overlay').addEventListener('click', e => { if (e.target.id === 'detail-overlay') closeDetail(); });
$('#detail-request').addEventListener('click', () => {
  setServiceType(SERVICES[currentService].formValue);
  closeDetail();
  showScreen('request');
});

/* ---------- 3. Support request form ---------- */
const form = $('#request-form');
const serviceBtn = $('#service-btn');
const serviceMenu = $('#service-menu');
let serviceType = '';

function setServiceType(value) {
  serviceType = value;
  $('#service-value').textContent = value || 'Select service type';
  serviceBtn.classList.toggle('placeholder', !value);
  if (value) clearError('service');
}

function openMenu() { serviceMenu.hidden = false; serviceBtn.setAttribute('aria-expanded', 'true'); }
function closeMenu() { serviceMenu.hidden = true; serviceBtn.setAttribute('aria-expanded', 'false'); }

serviceBtn.addEventListener('click', e => { e.stopPropagation(); serviceMenu.hidden ? openMenu() : closeMenu(); });
serviceMenu.addEventListener('click', e => {
  const li = e.target.closest('li');
  if (li) { setServiceType(li.dataset.value); closeMenu(); }
});
document.addEventListener('click', e => { if (!e.target.closest('.select-wrap')) closeMenu(); });

function updateServicePointNote() {
  const note = $('#service-point-note');
  note.hidden = !selectedServicePoint;
  note.textContent = selectedServicePoint ? `Service point: ${selectedServicePoint}` : '';
}

/* error helpers */
function setError(name, message) {
  const el = $(`[data-error-for="${name}"]`);
  el.textContent = message;
  el.closest('.field').classList.add('invalid');
}
function clearError(name) {
  const el = $(`[data-error-for="${name}"]`);
  el.textContent = '';
  el.closest('.field').classList.remove('invalid');
}

function validate() {
  let firstInvalid = null;
  const fail = (name, msg, focusEl) => { setError(name, msg); if (!firstInvalid) firstInvalid = focusEl; };

  const description = $('#description').value.trim();
  const priority = (form.elements.priority.value || '');
  const name = $('#name').value.trim();
  const email = $('#email').value.trim();
  const phone = $('#phone').value.trim();

  ['service', 'description', 'priority', 'name', 'email', 'phone'].forEach(clearError);

  if (!serviceType) fail('service', 'Please select a service type.', serviceBtn);
  if (description.length < 10) fail('description', 'Please describe the problem (at least 10 characters).', $('#description'));
  if (!priority) fail('priority', 'Please choose a priority level.', $('input[name=priority]'));
  if (name.length < 2) fail('name', 'Please enter your full name.', $('#name'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail('email', 'Please enter a valid email address.', $('#email'));
  if (!/^\+?[0-9\s\-()]{7,}$/.test(phone)) fail('phone', 'Please enter a valid phone number.', $('#phone'));

  if (firstInvalid) { firstInvalid.focus(); firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  return !firstInvalid;
}

form.addEventListener('submit', e => {
  e.preventDefault();
  if (!validate()) return;

  // Simulated submission: nothing is sent to a server or stored.
  const summary = [serviceType, form.elements.priority.value + ' priority', selectedServicePoint]
    .filter(Boolean).join(' · ');
  $('#success-summary').textContent = summary;
  $('#success-overlay').hidden = false;
});

// clear an error as soon as the user fixes the field
['description', 'name', 'email', 'phone'].forEach(id =>
  $('#' + id).addEventListener('input', () => clearError(id)));
$$('input[name=priority]').forEach(r => r.addEventListener('change', () => clearError('priority')));

function resetForm() {
  form.reset();
  setServiceType('');
  ['service', 'description', 'priority', 'name', 'email', 'phone'].forEach(clearError);
  selectedServicePoint = '';
  updateServicePointNote();
}

$('#cancel-btn').addEventListener('click', () => { resetForm(); showScreen('services'); });

$('#another-btn').addEventListener('click', () => {
  $('#success-overlay').hidden = true;
  resetForm();
  showScreen('request');
});
$('#back-home-btn').addEventListener('click', () => {
  $('#success-overlay').hidden = true;
  resetForm();
  showScreen('home');
});

/* ---------- 4. Map (Leaflet + OpenStreetMap, no API key) ---------- */
const SERVICE_POINTS = [
  { name: 'Athens Technical Service Hub', coords: [37.9838, 23.7275], info: 'Preventive maintenance & diagnostics', type: 'Preventive Maintenance' },
  { name: 'Patras Industrial Repair Center', coords: [38.2466, 21.7346], info: 'Equipment repairs', type: 'Equipment Repair' },
  { name: 'Thessaloniki Diagnostics Lab', coords: [40.6401, 22.9444], info: 'Technical diagnostics', type: 'Technical Diagnostics' },
  { name: 'Heraklion Service Point', coords: [35.3387, 25.1442], info: 'Preventive maintenance', type: 'Preventive Maintenance' }
];

function initMap() {
  if (map) { setTimeout(() => map.invalidateSize(), 50); return; }

  map = L.map('map-canvas', { zoomControl: true }).setView([38.6, 23.3], 6);

  // OpenStreetMap's own tile server blocks pages opened as local files (file://).
  // So: local testing -> Esri street map (free, no key); online (GitHub Pages) -> OpenStreetMap tiles.
  const openedAsFile = location.protocol === 'file:';
  const osmLink = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  if (openedAsFile) {
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: 'Local preview map: Tiles &copy; Esri'
    }).addTo(map);
  } else {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: osmLink
    }).addTo(map);
  }

  SERVICE_POINTS.forEach(p => {
    const marker = L.marker(p.coords, { title: p.name }).addTo(map);
    const box = document.createElement('div');
    box.innerHTML = `
      <div class="popup-title"></div>
      <div class="popup-text"></div>
      <button class="popup-btn" type="button">Request support here</button>`;
    box.querySelector('.popup-title').textContent = p.name;
    box.querySelector('.popup-text').textContent = p.info;
    box.querySelector('.popup-btn').addEventListener('click', () => {
      selectedServicePoint = p.name;
      setServiceType(p.type);
      map.closePopup();
      showScreen('request');
    });
    marker.bindPopup(box);
  });

  // zoom the map so that all service points are visible and well separated
  map.fitBounds(SERVICE_POINTS.map(p => p.coords), { padding: [40, 40] });

  setTimeout(() => map.invalidateSize(), 50);
}