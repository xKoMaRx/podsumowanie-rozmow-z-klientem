const scenarios = [
  {
    title: 'Wycena ogrodzenia panelowego',
    tone: 'sales',
    transcript: 'Klient potrzebuje wyceny ogrodzenia panelowego 120 mb z bramą i montazem. Termin przed wakacjami, budzet około 30 tys. Zalezy mu na szybkim potwierdzeniu i jednym kontakcie po stronie handlowca.',
  },
  {
    title: 'Wdrozenie serwisu awaryjnego',
    tone: 'crm',
    transcript: 'Maszyna zatrzymuje sie po 10 minutach pracy, produkcja stoi i potrzebny jest technik jeszcze dzis. Klient prosi o pilna reakcje, podaje numer seryjny i chce info kto przejmie temat.',
  },
  {
    title: 'Regularny transport palet',
    tone: 'short',
    transcript: 'Szukaja przewoznika na regularne wysylki paletowe z magazynu. Interesuje ich start wspolpracy, wstepna stawka, czas realizacji i kontakt do osoby odpowiedzialnej za logistyke.',
  },
  {
    title: 'Follow-up po rozmowie o CRM',
    tone: 'sales',
    transcript: 'Klient chce uporzadkowac follow-up po rozmowach i zaciagnac wszystko do CRM. Obawia sie chaosu po callach, chce notatke, mail i liste next stepow po kazdym spotkaniu.',
  },
];

const summaryRules = [
  { keys: ['ogrodz', 'bram', 'montaz', 'panel'], area: 'Sprzedaz / ogrodzenia', outcome: 'Wycena i konsultacja handlowa', owner: 'Handlowiec' },
  { keys: ['maszyn', 'przestoj', 'awari', 'technik', 'serwis'], area: 'Serwis / utrzymanie ruchu', outcome: 'Pilna eskalacja do serwisu', owner: 'Serwis techniczny' },
  { keys: ['transport', 'palet', 'logist', 'magazyn'], area: 'Logistyka / transport', outcome: 'Przekazanie do spedycji', owner: 'Spedycja' },
  { keys: ['crm', 'follow-up', 'spotkan', 'call', 'notatk'], area: 'Proces sprzedazowy', outcome: 'Automatyzacja notatki i follow-upu', owner: 'Sales ops' },
];

const scenarioList = document.querySelector('#scenario-list');
const form = document.querySelector('#summary-form');
const tone = document.querySelector('#tone');
const title = document.querySelector('#title');
const transcript = document.querySelector('#transcript');
const loadSample = document.querySelector('#load-sample');
const tabs = document.querySelectorAll('.tab');
const panels = {
  'demo-panel': document.querySelector('#demo-panel'),
  'how-panel': document.querySelector('#how-panel'),
  'contact-panel': document.querySelector('#contact-panel'),
};

const summaryEl = document.querySelector('#summary-confidence');
const summaryBarEl = document.querySelector('#summary-bar');
const keyPointsEl = document.querySelector('#key-points');
const objectionsEl = document.querySelector('#objections');
const nextStepEl = document.querySelector('#next-step');
const crmNoteEl = document.querySelector('#crm-note');
const followUpEl = document.querySelector('#follow-up');
const analysisStateEl = document.querySelector('#analysis-state');
const submitButton = form.querySelector('button[type="submit"]');

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function detectToneTone(value) {
  return { sales: 'Sprzedazowe', crm: 'CRM', short: 'Krotki TL;DR' }[value] ?? 'Sprzedazowe';
}

function extractBudgetSignal(text) {
  const normalized = normalize(text);
  const budgetWindow = normalized.match(/budzet[^.\n]{0,60}/);
  const directMatch = budgetWindow?.[0].match(/(\d{1,3}\s?(?:tys|k)|\d{2,3}\s?tys|30k|50k)/)?.[0]
    ?? normalized.match(/(\d{1,3}\s?(?:tys|k)|\d{2,3}\s?tys|30k|50k)/)?.[0];

  return directMatch ? directMatch.replace(/\s+/g, ' ') : 'budzet nie padl wprost';
}

function detectSummary(text) {
  const normalized = normalize(text);
  const found = summaryRules.find((rule) => rule.keys.some((key) => normalized.includes(key))) ?? {
    area: 'Ogolna rozmowa handlowa',
    outcome: 'Zapisac notatke i wyslac follow-up',
    owner: 'Handlowiec',
  };

  const urgency = /piln|dzi[śs]|natychmiast|awari|przestoj|ekspres/.test(normalized);
  const budget = extractBudgetSignal(text);
  const objection = /drogo|termin|zastanow|musimy sprawdzic|obawa|brak decy/i.test(normalized)
    ? 'Pojawily sie obiekcje dotyczace ceny lub terminu.'
    : 'Brak wyraznych obiekcji w rozmowie.';
  const nextStep = urgency
    ? 'Oddzwonic natychmiast i potwierdzic dostepnosc oraz termin reakcji.'
    : 'Wyslac follow-up z podsumowaniem, pytaniami doprecyzowujacymi i terminem odpowiedzi.';

  return {
    ...found,
    urgency,
    budget,
    objection,
    nextStep,
    confidence: Math.min(0.58 + (urgency ? 0.18 : 0.08) + (budget !== 'budzet nie padl wprost' ? 0.12 : 0), 0.96),
    keyPoints: [
      found.area,
      `Cel klienta: ${found.outcome.toLowerCase()}`,
      `Budzet / sygnal finansowy: ${budget}`,
    ],
    crmNote: `Rozmowa: ${title.value || 'bez tytulu'}. Obszar: ${found.area}. Wlasciciel: ${found.owner}. Ustalenie: ${found.outcome}.`,
    followUp: urgency
      ? 'Dzieki za rozmowe. Potwierdzam, ze sprawa zostala oznaczona jako pilna. Wracamy do Ciebie z potwierdzeniem terminu jeszcze dzisiaj.'
      : 'Dzieki za rozmowe. W zalaczeniu przesylam podsumowanie ustalen i prosze o potwierdzenie brakujacych danych, zebysmy mogli przejsc do kolejnego kroku.',
  };
}

function renderResult(data) {
  const pct = Math.round(data.confidence * 100);
  summaryEl.textContent = `${pct}%`;
  summaryBarEl.style.width = `${pct}%`;
  keyPointsEl.textContent = data.keyPoints.join(' • ');
  objectionsEl.textContent = data.objection;
  nextStepEl.textContent = data.nextStep;
  crmNoteEl.textContent = data.crmNote;
  followUpEl.textContent = `(${detectToneTone(tone.value)}) ${data.followUp}`;
  analysisStateEl.textContent = data.urgency ? 'Wymaga reakcji' : 'Gotowe';
  analysisStateEl.style.borderColor = data.urgency ? 'rgba(245, 158, 11, 0.32)' : 'rgba(34, 197, 94, 0.28)';
  analysisStateEl.style.background = data.urgency ? 'rgba(245, 158, 11, 0.12)' : 'rgba(34, 197, 94, 0.12)';
  analysisStateEl.style.color = data.urgency ? '#fbbf24' : '#86efac';
}

function setPanel(panelId) {
  Object.entries(panels).forEach(([id, panel]) => {
    if (!panel) return;
    panel.hidden = id !== panelId;
  });
  tabs.forEach((tab) => tab.classList.toggle('is-active', tab.dataset.panel === panelId));
}

function renderScenarios() {
  scenarioList.innerHTML = '';
  scenarios.forEach((scenario, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `scenario-item${index === 0 ? ' is-active' : ''}`;
    button.innerHTML = `
      <div class="top">
        <strong>${scenario.title}</strong>
        <span class="badge">${index + 1}</span>
      </div>
      <p>${scenario.transcript}</p>
    `;
    button.addEventListener('click', () => {
      title.value = scenario.title;
      transcript.value = scenario.transcript;
      tone.value = scenario.tone;
      analyze(scenario.transcript, true);
      document.querySelectorAll('.scenario-item').forEach((el) => el.classList.remove('is-active'));
      button.classList.add('is-active');
    });
    scenarioList.appendChild(button);
  });
}

function analyze(seedText = '', keepTyping = false) {
  const text = `${title.value} ${transcript.value} ${seedText}`.trim();
  if (!text) return;
  analysisStateEl.textContent = 'Analiza';
  analysisStateEl.style.borderColor = 'rgba(139, 92, 246, 0.28)';
  analysisStateEl.style.background = 'rgba(124, 58, 237, 0.12)';
  analysisStateEl.style.color = '#c4b5fd';
  submitButton.disabled = true;
  submitButton.textContent = 'Analizuje...';

  window.mockApi.summarizeCall({ tone: tone.value, title: title.value, transcript: transcript.value })
    .then(() => {
      renderResult(detectSummary(text));
      if (!keepTyping) form.dataset.state = 'done';
    })
    .finally(() => {
      submitButton.disabled = false;
      submitButton.textContent = 'Podsumuj rozmowe';
    });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  analyze();
});

loadSample.addEventListener('click', () => {
  const scenario = scenarios[Math.floor(Math.random() * scenarios.length)];
  title.value = scenario.title;
  tone.value = scenario.tone;
  transcript.value = scenario.transcript;
  analyze(scenario.transcript);
});

tabs.forEach((tab) => {
  tab.addEventListener('click', () => setPanel(tab.dataset.panel));
});

tone.addEventListener('change', () => {
  if (transcript.value) analyze();
});

renderScenarios();
const initial = scenarios[0];
title.value = initial.title;
tone.value = initial.tone;
transcript.value = initial.transcript;
setPanel('demo-panel');
analyze(initial.transcript);
