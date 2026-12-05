const STORAGE_KEY = 'vvs-akuten-records-v1';
const form = document.querySelector('#job-form');
const message = document.querySelector('#message');
const views = [...document.querySelectorAll('.view')];
let messageTimer;
let records = loadRecords();

function loadRecords() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error('Datalagret har fel format.');
    return parsed;
  } catch (error) {
    showMessage(`Kunde inte läsa sparade uppgifter: ${error.message}`, true);
    return [];
  }
}

function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (error) {
    showMessage(`Kunde inte spara uppgifterna i webbläsaren: ${error.message}`, true);
    return false;
  }
  renderJobs();
  renderInvoiceResults();
  return true;
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('error', isError);
  message.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { message.hidden = true; }, 5000);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('sv-SE').format(date);
}

function formatMoney(value) {
  return `${new Intl.NumberFormat('sv-SE').format(Number(value) || 0)} kr`;
}

function todayLocal() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function renderJobs() {
  document.querySelector('#job-count').textContent = records.length;
  const container = document.querySelector('#recent-jobs');
  if (!records.length) {
    container.innerHTML = '<div class="empty-state"><strong>Inga arbeten ännu</strong>När du sparar ett arbetsunderlag visas det här.</div>';
    return;
  }
  const latest = [...records].reverse().slice(0, 8);
  container.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Kund</th><th>Arbete</th><th>Datum</th><th>Kostnad</th><th></th></tr></thead><tbody>${latest.map(record => `
    <tr>
      <td><strong>${escapeHtml(record.owner)}</strong><br>${escapeHtml(record.address)}</td>
      <td>${escapeHtml(record.work)}</td>
      <td>${escapeHtml(formatDate(record.date))}</td>
      <td>${escapeHtml(formatMoney(record.cost))}</td>
      <td><button class="delete-button" type="button" data-delete="${escapeHtml(record.id)}" aria-label="Ta bort arbete för ${escapeHtml(record.owner)}">Ta bort</button></td>
    </tr>`).join('')}</tbody></table></div>`;
}

function renderInvoiceResults() {
  const query = document.querySelector('#invoice-search').value.trim().toLocaleLowerCase('sv-SE');
  const results = document.querySelector('#invoice-results');
  if (!query) {
    results.innerHTML = '<div class="empty-state"><strong>Sök efter en kund</strong>Skriv ett kundnamn för att hitta arbetsunderlag.</div>';
    return;
  }
  const matches = [...records].reverse().filter(record => record.owner.toLocaleLowerCase('sv-SE').includes(query));
  if (!matches.length) {
    results.innerHTML = '<div class="empty-state"><strong>Inga matchande arbeten</strong>Kontrollera stavningen eller registrera ett nytt arbete.</div>';
    return;
  }
  results.innerHTML = matches.map(record => `
    <article class="panel invoice-result">
      <div><h3>${escapeHtml(record.owner)}</h3><p>${escapeHtml(record.work)} · ${escapeHtml(formatDate(record.date))} · ${escapeHtml(formatMoney(record.cost))}</p></div>
      <button class="button secondary" type="button" data-invoice="${escapeHtml(record.id)}">Visa faktura</button>
    </article>`).join('');
}

function showInvoice(record) {
  const preview = document.querySelector('#invoice-preview');
  const due = new Date(`${record.date}T00:00:00`);
  const day = due.getDate();
  due.setDate(1);
  due.setMonth(due.getMonth() + 1);
  const lastDay = new Date(due.getFullYear(), due.getMonth() + 1, 0).getDate();
  due.setDate(Math.min(day, lastDay));
  preview.innerHTML = `<div class="invoice-document">
    <header><div><h2>VVS Akuten</h2><p>Fakturaunderlag</p></div><div><span class="invoice-label">FAKTURADATUM</span><p>${escapeHtml(formatDate(record.date))}</p></div></header>
    <div class="invoice-details"><div><span class="invoice-label">KUND</span><p>${escapeHtml(record.owner)}<br>${escapeHtml(record.address)}</p></div><div><span class="invoice-label">FASTIGHET</span><p>${escapeHtml(record.type)}<br>${escapeHtml(record.estate)}</p></div></div>
    <div class="invoice-work"><span class="invoice-label">UTFÖRT ARBETE</span><p>${escapeHtml(record.work)}</p></div>
    <div class="invoice-total"><span>Att betala</span><span>${escapeHtml(formatMoney(record.cost))}</span></div>
    <p class="invoice-due">Betalas senast: ${escapeHtml(new Intl.DateTimeFormat('sv-SE').format(due))}</p>
  </div>
  <div class="invoice-actions"><button class="button secondary" type="button" id="close-invoice">Stäng</button><button class="button primary" type="button" id="print-invoice">Skriv ut / spara som PDF</button></div>`;
  preview.hidden = false;
  preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function csvEscape(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function makeCsv(headers, rows) {
  return `\uFEFF${[headers, ...rows].map(row => row.map(csvEscape).join(',')).join('\r\n')}\r\n`;
}

function downloadCsv(filename, contents) {
  const blob = new Blob([contents], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else value += character;
    } else if (character === '"' && value === '') quoted = true;
    else if (character === ',') {
      row.push(value);
      value = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && input[index + 1] === '\n') index += 1;
      row.push(value);
      if (row.some(cell => cell.trim())) rows.push(row);
      row = [];
      value = '';
    } else value += character;
  }
  if (quoted) throw new Error('CSV-filen innehåller ett ofullständigt citationstecken.');
  if (value || row.length) {
    row.push(value);
    if (row.some(cell => cell.trim())) rows.push(row);
  }
  return rows;
}

function parseDate(value) {
  const input = value.trim();
  let match = input.match(/^(\d{4})[-/]?(\d{2})[-/]?(\d{2})/);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  match = input.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (match) return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  throw new Error(`Ogiltigt datum i CSV-filen: ${input}`);
}

async function importCsvFiles(files) {
  const imported = {};
  for (const file of files) {
    const filename = file.name.toLocaleLowerCase('sv-SE');
    const rows = parseCsv(await file.text());
    if (!rows.length) continue;
    const header = rows.shift().map(cell => cell.trim().toLocaleLowerCase('sv-SE'));
    if (filename.includes('estate') || header[0] === 'fastighetstyp') imported.estates = rows;
    else if (filename.includes('invoice') || header[0] === 'fastighetsägare') imported.invoices = rows;
    else throw new Error(`Kunde inte känna igen CSV-filen "${file.name}". Välj invoices.csv och/eller estates.csv.`);
  }
  if (!imported.invoices && !imported.estates) throw new Error('De valda filerna innehåller inga poster.');
  const estates = imported.estates || [];
  let next;
  if (imported.invoices) {
    next = imported.invoices.map((row, index) => {
      if (row.length < 5) throw new Error(`Fakturarad ${index + 2} saknar kolumner.`);
      const cost = Number(row[4].trim());
      if (!Number.isSafeInteger(cost) || cost < 0 || cost > 2147483647) {
        throw new Error(`Ogiltig kostnad på fakturarad ${index + 2}.`);
      }
      const estate = estates[index] || [];
      return {
        id: crypto.randomUUID(),
        owner: row[0],
        address: row[1],
        date: parseDate(row[2]),
        work: row[3],
        cost,
        type: estate[0] || '',
        estate: estate[1] || ''
      };
    });
  } else {
    next = estates.map((row, index) => {
      if (row.length < 4) throw new Error(`Fastighetsrad ${index + 2} saknar kolumner.`);
      return {
        id: crypto.randomUUID(),
        owner: '',
        address: '',
        date: parseDate(row[2]),
        work: row[3],
        cost: 0,
        type: row[0],
        estate: row[1]
      };
    });
  }
  const previous = records;
  records = next;
  if (!saveRecords()) {
    records = previous;
    throw new Error('Importen kunde inte sparas. Kontrollera ledigt lagringsutrymme.');
  }
  document.querySelector('#import-files').value = '';
  document.querySelector('#file-note').textContent = 'Inga filer valda';
  document.querySelector('#invoice-preview').hidden = true;
  showMessage(`${records.length} ${records.length === 1 ? 'post importerad' : 'poster importerade'}.`);
}

document.querySelectorAll('[data-view]').forEach(button => {
  button.addEventListener('click', () => {
    const target = button.dataset.view;
    views.forEach(view => {
      const isActive = view.id === `view-${target}`;
      view.classList.toggle('active', isActive);
      view.hidden = !isActive;
    });
    document.querySelectorAll('[data-view]').forEach(item => item.classList.toggle('active', item === button));
    if (target === 'invoices') renderInvoiceResults();
  });
});

document.querySelectorAll('[data-go]').forEach(button => {
  button.addEventListener('click', () => document.querySelector(`[data-view="${button.dataset.go}"]`).click());
});

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const record = {
    id: crypto.randomUUID(),
    owner: data.get('owner').trim(),
    address: data.get('address').trim(),
    date: data.get('date'),
    work: data.get('work').trim(),
    type: data.get('type').trim(),
    cost: Number(data.get('cost')),
    estate: data.get('estate').trim()
  };
  if (!record.owner || !record.address || !record.work || !record.type || !record.estate ||
      !Number.isSafeInteger(record.cost) || record.cost < 0 || record.cost > 2147483647) {
    showMessage('Kontrollera att alla uppgifter är ifyllda och att kostnaden är ett heltal.', true);
    return;
  }
  records.push(record);
  if (saveRecords()) {
    form.reset();
    form.elements.date.value = todayLocal();
    showMessage('Arbetet har sparats på den här enheten.');
  } else records.pop();
});

document.querySelector('#recent-jobs').addEventListener('click', event => {
  const button = event.target.closest('[data-delete]');
  if (!button) return;
  const record = records.find(item => item.id === button.dataset.delete);
  if (!record || !window.confirm(`Ta bort arbetsunderlaget för ${record.owner}?`)) return;
  records = records.filter(item => item.id !== record.id);
  saveRecords();
  showMessage('Arbetet har tagits bort.');
});

document.querySelector('#invoice-search').addEventListener('input', () => {
  document.querySelector('#invoice-preview').hidden = true;
  renderInvoiceResults();
});

document.querySelector('#invoice-results').addEventListener('click', event => {
  const button = event.target.closest('[data-invoice]');
  if (!button) return;
  const record = records.find(item => item.id === button.dataset.invoice);
  if (record) showInvoice(record);
});

document.querySelector('#invoice-preview').addEventListener('click', event => {
  if (event.target.id === 'print-invoice') window.print();
  if (event.target.id === 'close-invoice') document.querySelector('#invoice-preview').hidden = true;
});

document.querySelector('#export-button').addEventListener('click', () => {
  downloadCsv('invoices.csv', makeCsv(
    ['Fastighetsägare', 'Adress', 'Datum', 'Arbete', 'Kostnad'],
    records.map(record => [record.owner, record.address, record.date.replaceAll('-', ''), record.work, record.cost])
  ));
  downloadCsv('estates.csv', makeCsv(
    ['Fastighetstyp', 'Beteckning', 'Datum', 'Arbete'],
    records.map(record => [record.type, record.estate, record.date.replaceAll('-', ''), record.work])
  ));
  showMessage('Säkerhetskopian laddas ner som två CSV-filer.');
});

document.querySelector('#import-files').addEventListener('change', async event => {
  const files = [...event.target.files];
  if (!files.length) return;
  document.querySelector('#file-note').textContent = files.map(file => file.name).join(', ');
  if (records.length && !window.confirm('Importen ersätter alla nuvarande poster. Fortsätta?')) {
    event.target.value = '';
    document.querySelector('#file-note').textContent = 'Inga filer valda';
    return;
  }
  try {
    await importCsvFiles(files);
  } catch (error) {
    showMessage(`Importen misslyckades: ${error.message}`, true);
  }
});

form.elements.date.value = todayLocal();
renderJobs();
renderInvoiceResults();
