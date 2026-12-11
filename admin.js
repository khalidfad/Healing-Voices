const loginPanel = document.querySelector('#login-panel');
const loginForm = document.querySelector('#login-form');
const passwordInput = document.querySelector('#admin-password');
const loginFeedback = document.querySelector('#login-feedback');
const dashboard = document.querySelector('#dashboard');
const dashboardFeedback = document.querySelector('#dashboard-feedback');
const attendeeRows = document.querySelector('#attendee-rows');
const emptyState = document.querySelector('#empty-state');
let adminPassword = '';
let attendees = [];
let registrationOpen = true;
const localApi = ['localhost', '127.0.0.1'].includes(location.hostname);
const apiUrl = (path, query = '') => localApi ? new URL(`local-api/${path}.php${query}`, location.href).toString() : `/api/${path}${query}`;

function authHeaders() {
  return { Authorization: `Basic ${btoa(`admin:${adminPassword}`)}` };
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = loginForm.querySelector('button');
  button.disabled = true;
  loginFeedback.textContent = 'Checking access…';
  adminPassword = passwordInput.value;
  try {
    await Promise.all([loadAttendees(), loadRegistrationStatus()]);
    loginPanel.hidden = true;
    dashboard.hidden = false;
    dashboardFeedback.textContent = '';
  } catch (error) {
    adminPassword = '';
    passwordInput.value = '';
    loginFeedback.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

async function loadAttendees() {
  const response = await fetch(apiUrl('attendees'), {headers: authHeaders(), cache: 'no-store'});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not load attendee list.');
  attendees = result.attendees || [];
  renderAttendees();
}


async function loadRegistrationStatus() {
  const response = await fetch(apiUrl('registration-status'), {headers:authHeaders(), cache:'no-store'});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not load registration status.');
  registrationOpen = result.open === true;
  renderRegistrationStatus();
}

function renderRegistrationStatus() {
  const panel = document.querySelector('.registration-control');
  panel.classList.toggle('is-paused', !registrationOpen);
  document.querySelector('#registration-state').textContent = registrationOpen ? 'open' : 'paused';
  document.querySelector('#registration-description').textContent = registrationOpen
    ? 'Anyone with the event link can register.'
    : 'The public form is closed. Visitors will be asked to check back soon.';
  const button = document.querySelector('#registration-toggle');
  button.textContent = registrationOpen ? 'Pause registration' : 'Resume registration';
  button.classList.toggle('danger', registrationOpen);
  button.classList.toggle('primary', !registrationOpen);
}

document.querySelector('#registration-toggle').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch(apiUrl('registration-status'), {
      method:'POST', headers:{...authHeaders(), 'Content-Type':'application/json'},
      body:JSON.stringify({open:!registrationOpen})
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not update registration status.');
    registrationOpen = result.open === true;
    renderRegistrationStatus();
    setFeedback(registrationOpen ? 'Registration is open again.' : 'Registration is paused. New signups are blocked.');
  } catch (error) {
    setFeedback(error.message || 'Could not update registration status.', true);
  } finally {
    button.disabled = false;
  }
});

function renderAttendees() {
  attendeeRows.replaceChildren();
  document.querySelector('#attendee-count').textContent = attendees.length;
  document.querySelector('#attendee-label').textContent = attendees.length === 1 ? 'attendee' : 'attendees';
  emptyState.hidden = attendees.length > 0;
  document.querySelectorAll('[data-export]').forEach(button => { button.disabled = attendees.length === 0; });
  for (const person of attendees) {
    const row = document.createElement('tr');
    const date = new Date(person.registeredAt);
    const values = [person.number, person.name, person.email, person.phone, Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-NG', {dateStyle:'medium', timeStyle:'short'})];
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }
    const actionCell = document.createElement('td');
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'attendee-delete';
    deleteButton.dataset.deleteId = person.id;
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', `Delete registration for ${person.name}`);
    actionCell.append(deleteButton);
    row.append(actionCell);
    attendeeRows.append(row);
  }
}

attendeeRows.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete-id]');
  if (!button || !attendeeRows.contains(button)) return;
  const person = attendees.find(item => String(item.id) === button.dataset.deleteId);
  if (!person) return;
  if (!window.confirm(`Delete ${person.name}'s registration? This action cannot be undone.`)) return;
  button.disabled = true;
  try {
    const response = await fetch(apiUrl('attendees', `?id=${encodeURIComponent(person.id)}`), {method:'DELETE', headers:authHeaders()});
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || 'Could not delete this attendee.');
    attendees = attendees.filter(item => String(item.id) !== String(person.id));
    renderAttendees();
    setFeedback(`${person.name}'s registration was deleted.`);
  } catch (error) {
    button.disabled = false;
    setFeedback(error.message || 'Could not delete this attendee.', true);
  }
});

function exportRows() {
  return attendees.map(person => [
    person.number, person.name, person.email, person.phone,
    new Date(person.registeredAt).toLocaleString('en-NG', {dateStyle:'medium', timeStyle:'short'})
  ]);
}

function setFeedback(message, isError = false) {
  dashboardFeedback.textContent = message;
  dashboardFeedback.style.color = isError ? '#a33e4f' : '#52745e';
}

function safeFileDate() {
  return new Date().toISOString().slice(0, 10);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function exportPdf() {
  if (!window.jspdf?.jsPDF) throw new Error('PDF export library did not load. Refresh and try again.');
  const doc = new window.jspdf.jsPDF({orientation:'landscape', unit:'pt', format:'a4'});
  doc.setTextColor(61, 43, 68);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('Healing voices 2.0 - 2026', 40, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(120, 108, 124);
  doc.text(`Attendee list · ${attendees.length} registered · exported ${new Date().toLocaleString('en-NG')}`, 40, 60);
  doc.autoTable({
    startY: 78,
    head: [['No.', 'Full name', 'Email', 'Phone', 'Registered']],
    body: exportRows(),
    theme: 'grid',
    styles: {font:'helvetica', fontSize:9, cellPadding:7, textColor:[53,45,58], lineColor:[230,222,232]},
    headStyles: {fillColor:[78,59,85], textColor:[255,255,255], fontStyle:'bold'},
    alternateRowStyles: {fillColor:[249,245,250]},
    margin: {left:40, right:40},
  });
  doc.save(`healing-voices-attendees-${safeFileDate()}.pdf`);
}

function exportExcel() {
  if (!window.XLSX) throw new Error('Excel export library did not load. Refresh and try again.');
  const rows = attendees.map(person => ({
    'Participant no.': person.number,
    'Full name': person.name,
    Email: person.email,
    Phone: person.phone,
    'Registered at': new Date(person.registeredAt).toLocaleString('en-NG', {dateStyle:'medium', timeStyle:'short'}),
  }));
  const worksheet = window.XLSX.utils.json_to_sheet(rows, {header:['Participant no.','Full name','Email','Phone','Registered at']});
  worksheet['!cols'] = [{wch:18},{wch:28},{wch:34},{wch:22},{wch:26}];
  const workbook = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendees');
  window.XLSX.writeFile(workbook, `healing-voices-attendees-${safeFileDate()}.xlsx`);
}

const xmlEscape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
function wordCell(value, width, header = false) {
  const fill = header ? '<w:shd w:fill="4E3B55"/><w:tcMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:start w:w="100" w:type="dxa"/><w:end w:w="100" w:type="dxa"/></w:tcMar>' : '<w:tcMar><w:top w:w="75" w:type="dxa"/><w:bottom w:w="75" w:type="dxa"/><w:start w:w="100" w:type="dxa"/><w:end w:w="100" w:type="dxa"/></w:tcMar>';
  const color = header ? 'FFFFFF' : '302836';
  const bold = header ? '<w:b/>' : '';
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${fill}<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:after="0"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:color w:val="${color}"/><w:sz w:val="18"/>${bold}</w:rPr><w:t xml:space="preserve">${xmlEscape(value)}</w:t></w:r></w:p></w:tc>`;
}

async function exportWord() {
  if (!window.JSZip) throw new Error('Word export library did not load. Refresh and try again.');
  const headings = ['Participant no.','Full name','Email','Phone','Registered'];
  const widths = [1500,2500,3900,2300,3600];
  const data = [headings, ...exportRows()];
  const tableRows = data.map((row, rowIndex) => `<w:tr>${row.map((value, colIndex) => wordCell(value, widths[colIndex], rowIndex === 0)).join('')}</w:tr>`).join('');
  const grid = widths.map(width => `<w:gridCol w:w="${width}"/>`).join('');
  const borders = '<w:tblBorders><w:top w:val="single" w:sz="5" w:color="D9CFDC"/><w:left w:val="single" w:sz="5" w:color="D9CFDC"/><w:bottom w:val="single" w:sz="5" w:color="D9CFDC"/><w:right w:val="single" w:sz="5" w:color="D9CFDC"/><w:insideH w:val="single" w:sz="4" w:color="EAE4EB"/><w:insideV w:val="single" w:sz="4" w:color="EAE4EB"/></w:tblBorders>';
  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="120"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:color w:val="4E3B55"/><w:sz w:val="34"/></w:rPr><w:t>Healing voices 2.0 - 2026</w:t></w:r></w:p><w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="320"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:color w:val="827987"/><w:sz w:val="20"/></w:rPr><w:t>Attendee list · ${attendees.length} registered · exported ${xmlEscape(new Date().toLocaleString('en-NG'))}</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="fixed"/>${borders}</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${tableRows}</w:tbl><w:sectPr><w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const zip = new window.JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', docXml);
  const blob = await zip.generateAsync({type:'blob', mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  downloadBlob(blob, `healing-voices-attendees-${safeFileDate()}.docx`);
}

for (const button of document.querySelectorAll('[data-export]')) {
  button.addEventListener('click', async () => {
    try {
      if (button.dataset.export === 'pdf') exportPdf();
      else if (button.dataset.export === 'xlsx') exportExcel();
      else await exportWord();
      setFeedback('Export ready.');
    } catch (error) {
      setFeedback(error.message || 'Export failed.', true);
    }
  });
}

document.querySelector('#clear-list').addEventListener('click', async event => {
  if (!attendees.length) return;
  if (!window.confirm(`Delete all ${attendees.length} registrations and restart participant numbers at 01? This cannot be undone.`)) return;
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch(apiUrl('attendees'), {method:'DELETE', headers:authHeaders()});
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || 'Could not clear the list.');
    attendees = [];
    renderAttendees();
    setFeedback('The attendee list was cleared. New registrations will start at 01.');
  } catch (error) {
    setFeedback(error.message || 'Could not clear the list.', true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#logout').addEventListener('click', () => {
  adminPassword = '';
  attendees = [];
  attendeeRows.replaceChildren();
  dashboard.hidden = true;
  loginPanel.hidden = false;
  loginFeedback.textContent = '';
  passwordInput.value = '';
  passwordInput.focus();
});
