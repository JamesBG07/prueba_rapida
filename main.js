
const PLACES = ['El parque', 'El hospital', 'El colegio', 'La plaza', 'El coliseo'],
  OTHER = 'Otro lugar',
  MIN_PRICE = 1000,
  LIMIT = 45;

const $ = (id) => document.getElementById(id);
const trip_price = 5000

const fresh = () => ({
  st: 'idle',
  from: 'El parque',
  fromText: '', // lugar escrito cuando from es "Otro lugar"
  ref: '',
  to: '',
  toText: '', // lugar escrito cuando to es "Otro lugar"
  custom: false, // el pasajero quiere ofrecer otro valor
  value: '', // valor ofrecido o acordado, solo dígitos
  proposing: false, // el conductor está escribiendo otro valor
  offer: '', // valor que propone el conductor, solo dígitos
  last: null, // último viaje, para repetirlo
  when: 'now',
  day: 'Hoy',
  time: '',
  avail: true,
  left: LIMIT,
  trips: 0,
  cash: 0,
  err: '',
  derr: '',
  note: '',
  dnote: '',
  by: '',
});


let s = fresh(),
  timer,
  audio;


const esc = (t) =>
  t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = (n) => '$' + n.toLocaleString('es-CO');
const toName = () => (s.to === OTHER ? s.toText.trim() : s.to);
const fromName = () => (s.from === OTHER ? s.fromText.trim() : s.from);
// Un lugar escrito a mano no tiene tarifa fija.
const far = () => s.to === OTHER || s.from === OTHER;
// Valor del viaje en pesos, o null si todavía no hay valor.
const amount = () => (s.value ? Number(s.value) : far() ? null : trip_price);
const price = () => (amount() === null ? 'Por acordar' : money(amount()));
const digits = (t) => t.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6);
const dots = (v) => (v ? Number(v).toLocaleString('es-CO') : '');

/* ===== 4. Piezas de HTML que se repiten en varias pantallas ===== */
// a: acción que ejecuta, t: texto, c: clase CSS.
const btn = (a, t, c = 'go') => `<button class="${c}" data-a="${a}">${t}</button>`;

// Hora y fecha del servicio en formato legible (12 horas).
const hour = () => {
  const [h, m] = s.time.split(':');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};
const at = () => (s.when === 'now' ? 'Ahora mismo' : `${s.day}, ${hour()}`);

// Bloques visuales: ruta, tarifa, barra de espera, conductor y contacto.
const route = () =>
  `<div class="route"><div><span>Recoger en</span><b>${esc(fromName())}</b>${s.ref ? `<div>${esc(s.ref)}</div>` : ''}</div><div><span>Llevar a</span><b>${esc(toName())}</b></div><div><span>Cuándo</span><b>${at()}</b></div></div>`;
const fare = () => `<div class="fare"><span>Tarifa</span><b>${price()}</b></div>`;
const moneyInput = (id, label, v) =>
  `<div><label for="${id}">${label}</label><input id="${id}" inputmode="numeric" autocomplete="off" value="${dots(v)}" placeholder="Ejemplo: 8.000"></div>`;
const placeInput = (id, label, v) =>
  `<div><label for="${id}">${label}</label><input id="${id}" value="${esc(v)}" placeholder="Vereda, barrio o finca" maxlength="60"></div>`;
const wait = () =>
  `<div class="wait"><i class="wi" style="width:${(s.left / LIMIT) * 100}%"></i></div>`;
const driver = () =>
  `<div class="person"><div class="face">CR</div><div><b>Carlos Ramírez</b><br><span class="plate">ABC 12D</span></div></div>`;
const contact = (w) =>
  `<div class="grid">${btn('call' + w, 'Llamar', 'alt')}${btn('wa' + w, 'WhatsApp', 'alt')}</div><p class="note">${w === 'P' ? s.note : s.dnote}</p>`;

/* ===== 5. Pantallas: devuelven el HTML según la etapa (s.st) ===== */
// Pantalla del pasajero.
function pas() {
  const cancel = btn('cancelP', 'Cancelar servicio', 'alt danger');
  switch (s.st) {
    case 'idle':
      return `<h3>¿Para dónde va?</h3>
 ${s.last ? btn('repeat', `Repetir viaje a ${esc(s.last.to === OTHER ? s.last.toText : s.last.to)}`, 'alt') : ''}
 <div class="grid">${[...PLACES, OTHER].map((p) => `<button class="opt" data-a="to" data-v="${p}" aria-pressed="${s.to === p}">${p}</button>`).join('')}</div>
 ${s.to === OTHER ? placeInput('toText', '¿A qué lugar va?', s.toText) : ''}
 <div><label for="from">¿Dónde lo recogemos?</label><select id="from">${[...PLACES, OTHER].map((p) => `<option ${p === s.from ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
 ${s.from === OTHER ? placeInput('fromText', '¿En qué lugar está?', s.fromText) : ''}
 <div><label for="ref">Una seña para encontrarlo (opcional)</label><input id="ref" value="${esc(s.ref)}" placeholder="Al frente de la panadería" maxlength="60"></div>
 <div class="grid"><button class="opt" data-a="when" data-v="now" aria-pressed="${s.when === 'now'}">Ahora</button><button class="opt" data-a="when" data-v="later" aria-pressed="${s.when === 'later'}">Agendar</button></div>
 ${s.when === 'later' ? `<div class="grid"><div><label for="day">Día</label><select id="day">${['Hoy', 'Mañana'].map((d) => `<option ${d === s.day ? 'selected' : ''}>${d}</option>`).join('')}</select></div><div><label for="time">Hora</label><input type="time" id="time" value="${s.time}"></div></div>` : ''}
 <div class="push">${fare()}${far() || s.custom ? moneyInput('value', '¿Cuánto quiere ofrecer? (opcional)', s.value) : ''}${far() ? '<p class="muted">Si lo deja vacío, el conductor le propone el valor y usted decide.</p>' : btn('custom', s.custom ? 'Usar la tarifa fija' : 'Ofrecer otro valor', 'alt')}${s.err ? `<p class="danger" role="alert">${s.err}</p>` : ''}${btn('ask', s.when === 'now' ? 'Pedir mototaxi' : 'Agendar mototaxi')}</div>`;
    case 'search':
      return `<h3>Buscando conductor</h3><p class="muted">Ya les avisamos a los conductores disponibles.</p>${wait()}${route()}${fare()}<div class="push">${cancel}</div>`;
    case 'offer':
      return `<h3>Carlos le propone un valor</h3>${driver()}${route()}<div class="fare"><span>Valor propuesto</span><b>${money(Number(s.offer))}</b></div><div class="push">${btn('takeOffer', 'Aceptar valor')}${btn('retry', 'Buscar otro conductor', 'alt')}${cancel}</div>`;
    case 'none':
      return `<h3>Nadie pudo tomar el servicio</h3><p class="muted">Puede intentar otra vez o pedirlo por WhatsApp.</p>${route()}<div class="push"><p class="note">${s.note}</p>${btn('retry', 'Buscar otra vez')}${btn('waCentral', 'Pedir por WhatsApp', 'alt')}${btn('home', 'Cambiar los datos', 'alt')}</div>`;
    case 'booked':
      return `<h3>Su servicio quedó agendado</h3>${driver()}${route()}${fare()}${contact('P')}<div class="push">${cancel}</div>`;
    case 'coming':
      return `<h3>Carlos va a recogerlo</h3>${driver()}${route()}${fare()}${contact('P')}<div class="push">${cancel}</div>`;
    case 'here':
      return `<h3>Su mototaxi ya llegó</h3><p>Revise que la placa sea la misma antes de subirse.</p>${driver()}${route()}${contact('P')}<div class="push">${cancel}</div>`;
    case 'ride':
      return `<h3>Va en camino a ${esc(toName())}</h3>${driver()}${route()}${fare()}<p class="muted">Se paga en efectivo al llegar.</p>`;
    case 'done':
      return `<h3>Llegó a su destino</h3><p>Páguele al conductor en efectivo.</p>${fare()}<p class="lab">¿Cómo le fue con Carlos?</p><div class="grid"><button class="opt" data-a="rate">Bien</button><button class="opt" data-a="rate">Tuve un problema</button></div><p class="note">${s.note}</p><div class="push">${btn('home', 'Pedir otro servicio')}</div>`;
    case 'cancel':
      return `<h3>Servicio cancelado</h3><p>${s.by === 'P' ? 'Usted canceló. El conductor ya fue avisado.' : 'El conductor tuvo que cancelar. Puede buscar otro.'}</p>${route()}<div class="push">${btn('retry', 'Buscar otro conductor')}${btn('home', 'Volver al inicio', 'alt')}</div>`;
  }
}


function drv() {
  const cancel = btn('cancelD', 'No puedo hacer el viaje', 'alt');
  switch (s.st) {
    case 'search': {
      if (!s.avail) break;
      // Sin valor definido, el conductor tiene que proponer uno.
      const writing = s.proposing || amount() === null;
      const answer = writing
        ? `${moneyInput('offer', '¿Cuánto cobra por este viaje?', s.offer)}${s.derr ? `<p class="note" role="alert">${s.derr}</p>` : ''}${btn('sendOffer', 'Enviar valor')}${amount() === null ? '' : btn('propose', 'Volver', 'alt')}`
        : `${btn('accept', `Aceptar por ${price()}`)}${btn('propose', 'Proponer otro valor', 'alt')}`;
      return `<h3>${s.when === 'now' ? 'Nuevo servicio' : 'Servicio para agendar'}</h3><p>Responda en <b class="cnt">${s.left}</b> segundos</p>${wait()}${route()}${fare()}<div class="push">${answer}${btn('pass', 'No puedo', 'alt')}</div>`;
    }
    case 'offer':
      return `<h3>Esperando a María</h3><p class="muted">Le avisamos cuando responda su propuesta.</p>${route()}<div class="fare"><span>Usted propuso</span><b>${money(Number(s.offer))}</b></div><div class="push">${cancel}</div>`;
    case 'booked':
      return `<h3>Servicio agendado</h3>${route()}${fare()}${contact('D')}<div class="push">${btn('leave', 'Salir a recoger')}${cancel}</div>`;
    case 'coming':
      return `<h3>Vaya a recoger a María</h3>${route()}${fare()}${contact('D')}<div class="push">${btn('arrive', 'Ya llegué')}${cancel}</div>`;
    case 'here':
      return `<h3>Avísenos cuando María se suba</h3>${route()}${contact('D')}<div class="push">${btn('start', 'Empezar viaje')}${cancel}</div>`;
    case 'ride':
      return `<h3>Lleve a María a ${esc(toName())}</h3>${route()}${fare()}<div class="push">${btn('finish', 'Terminar viaje')}</div>`;
  }
  const msg =
    s.st === 'done'
      ? `<p class="note">Viaje terminado. Cobre: ${price()}.</p>`
      : s.st === 'cancel'
        ? `<p class="note">${s.by === 'P' ? 'El pasajero canceló el servicio.' : 'Usted canceló el servicio.'}</p>`
        : '';
  return `${msg}<h3>${s.avail ? 'Esperando servicios' : 'Está en descanso'}</h3><p class="muted">${s.avail ? 'Le va a sonar el celular cuando alguien pida.' : 'No le van a llegar servicios hasta que se ponga disponible.'}</p><div class="push"><div class="fare"><span>Viajes de hoy</span><b>${s.trips}</b></div><div class="fare"><span>Total de hoy</span><b>${money(s.cash)}</b></div></div>`;
}

function render() {
  $('P').innerHTML = pas();
  $('D').innerHTML = drv();
  $('av').textContent = s.avail ? 'Disponible' : 'En descanso';
  $('av').setAttribute('aria-pressed', s.avail);
  const t = document.body.dataset.tab;
  $('tp').setAttribute('aria-pressed', t === 'p');
  $('td').setAttribute('aria-pressed', t === 'd');
  $('tp').textContent = s.st === 'offer' ? 'Pasajero: 1 propuesta' : 'Pasajero';
  $('td').textContent = s.st === 'search' && s.avail ? 'Conductor: 1 nuevo' : 'Conductor';
}

function ring() {
  try {
    audio = audio || new (window.AudioContext || webkitAudioContext)();
    audio.resume();
    [0, 0.25, 0.5].forEach((d, i) => {
      const o = audio.createOscillator(),
        g = audio.createGain();
      o.frequency.value = i % 2 ? 660 : 880;
      g.gain.value = 0.2;
      o.connect(g).connect(audio.destination);
      o.start(audio.currentTime + d);
      o.stop(audio.currentTime + d + 0.18);
    });
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}


function search() {
  clearInterval(timer);
  s.st = 'search';
  s.left = LIMIT;
  s.note = s.dnote = s.err = s.derr = s.offer = '';
  s.proposing = false;
  if (s.avail) ring();
  timer = setInterval(() => {
    s.left--;
    if (s.left <= 0) {
      clearInterval(timer);
      s.st = 'none';
      return render();
    }
    document.querySelectorAll('.wi').forEach((e) => (e.style.width = (s.left / LIMIT) * 100 + '%'));
    document.querySelectorAll('.cnt').forEach((e) => (e.textContent = s.left));
  }, 1000);
}


const go = (st) => {
  clearInterval(timer);
  s.st = st;
  s.note = s.dnote = '';
};

const demo = (t) => `En la app real se abre ${t}.`;

// Al volver a una ruta de tarifa fija se descarta el valor escrito para otro lugar.
const dropValue = () => {
  if (!far() && !s.custom) s.value = '';
};
const focus = (id) => $(id) && $(id).focus();
const badValue = (v) => v && Number(v) < MIN_PRICE;

const A = {
  to: (v) => {
    s.to = v;
    s.err = '';
    dropValue();
  },
  custom() {
    s.custom = !s.custom;
    s.value = s.err = '';
  },
  repeat() {
    Object.assign(s, s.last, { err: '' });
  },
  propose() {
    s.proposing = !s.proposing;
    s.offer = s.derr = '';
  },
  sendOffer() {
    if (!s.offer) s.derr = 'Escriba el valor.';
    else if (badValue(s.offer)) s.derr = `El valor mínimo es ${money(MIN_PRICE)}.`;
    else {
      go('offer');
      ring();
    }
  },
  takeOffer() {
    s.value = s.offer;
    A.accept();
  },
  when: (v) => {
    s.when = v;
    s.err = '';
  },
  ask() {
    if (!s.to) s.err = 'Elija para dónde va.';
    else if (!toName()) s.err = 'Escriba a qué lugar va.';
    else if (!fromName()) s.err = 'Escriba en qué lugar está.';
    else if (toName().toLowerCase() === fromName().toLowerCase())
      s.err = 'El destino y el punto de recogida son iguales.';
    else if (badValue(s.value)) s.err = `El valor mínimo es ${money(MIN_PRICE)}.`;
    else if (s.when === 'later' && !s.time) s.err = 'Elija la hora.';
    else if (
      s.when === 'later' &&
      s.day === 'Hoy' &&
      s.time <= new Date().toTimeString().slice(0, 5)
    )
      s.err = 'Esa hora ya pasó. Elija otra.';
    else search();
  },
  retry: search,
  accept() {
    go(s.when === 'now' ? 'coming' : 'booked');
  },
  pass() {
    go('none');
  },
  leave() {
    go('coming');
  },
  arrive() {
    go('here');
  },
  start() {
    go('ride');
  },
  finish() {
    s.trips++;
    s.cash += amount();
    const { to, toText, from, fromText, ref, value } = s;
    s.last = { to, toText, from, fromText, ref, value, custom: !!value };
    go('done');
  },
  cancelP() {
    s.by = 'P';
    go('cancel');
  },
  cancelD() {
    s.by = 'D';
    go('cancel');
  },
  home() {
    go('idle');
    s.to = s.toText = s.value = s.offer = '';
    s.custom = false;
    s.ref = '';
    s.when = 'now';
    s.time = '';
  },
  avail() {
    s.avail = !s.avail;
    if (s.avail && s.st === 'search') ring();
  },
  callP() {
    s.note = demo('la llamada');
  },
  waP() {
    s.note = demo('WhatsApp');
  },
  callD() {
    s.dnote = demo('la llamada');
  },
  waD() {
    s.dnote = demo('WhatsApp');
  },
  waCentral() {
    s.note = demo('el WhatsApp de la central');
  },
  rate() {
    s.note = 'Gracias por contarnos.';
  },
  tab(v) {
    document.body.dataset.tab = v;
  },
  reset() {
    clearInterval(timer);
    s = fresh();
    document.body.dataset.tab = 'p';
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const old = s.st,
    y = $('P').scrollTop;
  A[b.dataset.a](b.dataset.v);
  render();
  $('P').scrollTop = s.err ? 1e4 : old === s.st ? y : 0;
  // Deja listo para escribir el campo que se acaba de abrir.
  if (b.dataset.a === 'to' && s.to === OTHER) focus('toText');
  if (b.dataset.a === 'custom') focus('value');
  if (b.dataset.a === 'propose') focus('offer');
});

document.addEventListener('input', (e) => {
  const { id } = e.target;
  if (id === 'value' || id === 'offer') {
    s[id] = digits(e.target.value);
    e.target.value = dots(s[id]);
  } else if (['from', 'fromText', 'toText', 'ref', 'day', 'time'].includes(id)) {
    s[id] = e.target.value;
  } else return;
  if (id === 'from') {
    s.err = '';
    dropValue();
    render();
    focus(s.from === OTHER ? 'fromText' : 'from');
  }
  if (id === 'value') document.querySelector('#P .fare b').textContent = price();
});

render();
