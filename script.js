const form = document.querySelector('#signup-form');
const country = document.querySelector('#country');
const callingCode = document.querySelector('#calling-code');
const success = document.querySelector('#success-state');
const guestFirst = document.querySelector('#guest-first');
const guestNumber = document.querySelector('#guest-number');
const participantNumberInput = document.querySelector('#participant-number');
let guest = {};
country.addEventListener('change', () => { callingCode.value = country.value; });

async function readRegistrationResponse(response) {
  const body = await response.text();
  try {
    return JSON.parse(body);
  } catch {
    const path = new URL(response.url, window.location.href).pathname;
    if (response.status === 404 || /^\s*Not Found\b/i.test(body)) {
      throw new Error(`Registration API not found at ${path}. Open the site through XAMPP at http://localhost/web/hv/ and make sure Apache is running.`);
    }
    throw new Error(`Registration API returned a non-JSON response (${response.status}). Make sure Apache and PHP are running in XAMPP.`);
  }
}

const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
}), {threshold: .12});
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

const menuToggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.site-header nav');
menuToggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open'); menuToggle.setAttribute('aria-expanded', 'false');
}));

const speakerDialog = document.querySelector('#speaker-dialog');
const speakerBioContent = document.querySelector('#speaker-bio-content');
const speakerBios = {
  'speaker-olatayo': `<div class="bio-profile-layout"><img class="bio-photo" src="images/speaker-1.jpeg" alt="Olatayo Shamsudeen Ishola"><div class="bio-copy"><p class="eyebrow">GUEST SPEAKER · REBUILD</p><h2 id="speaker-dialog-title">Olatayo Shamsudeen Ishola</h2><p class="bio-lede">A clinical research and public health professional, philanthropist, and entrepreneur committed to helping people rebuild.</p><section><h3>Education &amp; research</h3><p>Olatayo is a humble Muslim and a graduate of Science Laboratory Technology (SLT) from LAUTECH, Ogbomosho. He went on to earn an M.Sc. in Microbiology from the University of Lagos and an M.Sc. in Public Health from the University of Hertfordshire, Hatfield, UK.</p><p>He has worked in clinical research for eight years. He is a Senior Clinical Research Associate and Regulatory Officer at MCT-CRO in Tunisia, and a Senior Clinical Research Associate for TotalTrials in the United States.</p></section><section><h3>Philanthropy &amp; ventures</h3><p>Olatayo is the founder of MAY Philanthropic Foundation, which supports people living with sickle cell disease through medication, social welfare, and healthcare support that can improve quality of life.</p><p>He is also the founder of the Call a Doctor medical app, a CLITN-PHARMACADEMY company; CEO of STARLINGS HOSPITALITY, bringing shopping ideas into travel; and CEO of Bulwark Autos, a Bulwark Global Designs company that imports pristine vehicles for clients.</p></section><section><h3>Beyond work</h3><p>A regular blood donor, Olatayo enjoys travelling, reading, meeting new people, exploring, and breaking new ground. He is a goal-getter, husband, and father of two.</p></section></div></div>`,
  'speaker-two': `<div class="bio-profile-layout"><img class="bio-photo" src="images/speaker-2.jpeg" alt="Sulaimon Aramide Madinat"><div class="bio-copy"><p class="eyebrow">GUEST SPEAKER · RECONNECT</p><h2 id="speaker-dialog-title">Sulaimon Aramide Madinat</h2><p class="bio-lede">A compassionate social welfare professional dedicated to healing, empowering, and reintegrating vulnerable people.</p><section><h3>Social welfare &amp; rehabilitation</h3><p>Sulaimon is a Chief Social Welfare Officer with the Lagos State Ministry of Youth and Social Development. She currently serves at the Tajudeen Olusi Rehabilitation and Vocational Training Centre in Ajah, within the Drugs Unit of the Ministry’s Rehabilitation Unit.</p><p>Her work includes the assessment, counselling, rehabilitation, and reintegration of people affected by drug abuse, as well as other vulnerable people who need care and support.</p></section><section><h3>Family and youth support</h3><p>She has also served in the Family Social Welfare Unit, including Reconciliation and Correctional Homes, where she worked in family mediation, child welfare, and the rehabilitation of children and young people in conflict with the law. She also participates in the Psychiatric Medical Social Welfare Unit at Yaba.</p></section><section><h3>Training &amp; professional service</h3><p>Sulaimon is a committed member of the Nigeria Association of Social Workers (NASOW), Lagos State Chapter. She holds a Certificate in Medical Social Work from La Plage Meta Verse Organisation, recognised internationally, with training in psychosocial support, patient care, and community-based rehabilitation.</p><p>Known for her compassion, professionalism, and dedication, she supports the Ministry’s vision of healing, empowering, and reintegrating vulnerable people so that no one is left behind in Lagos State.</p></section></div></div>`,
  'speaker-three': `<div class="placeholder-bio"><div class="placeholder-art placeholder-three" aria-hidden="true"><span class="placeholder-orbit"></span><span class="placeholder-initial">03</span><span class="placeholder-plus">+</span></div><div><p class="eyebrow">SPEAKER 03</p><h2 id="speaker-dialog-title">Speaker announcement coming soon</h2><p>We’re preparing to introduce another voice joining Healing voices 2.0 - 2026. Check back soon for their name, story, and session topic.</p></div></div>`
};

document.querySelectorAll('.speaker-card').forEach(card => card.addEventListener('click', () => {
  speakerBioContent.innerHTML = speakerBios[card.dataset.bio];
  speakerDialog.showModal();
}));
document.querySelector('.dialog-cancel').addEventListener('click', () => speakerDialog.close());
document.querySelector('.dialog-x').addEventListener('click', () => speakerDialog.close());
speakerDialog.addEventListener('click', event => {
  if (event.target === speakerDialog) speakerDialog.close();
});


form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.querySelector('span').textContent = 'Sending your RSVP…';
  const data = new FormData(form);
  try {
    const response = await fetch(form.action, {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'}, body:JSON.stringify({
      name:data.get('Full name'), email:data.get('Email'),
      phone:`${country.value} ${document.querySelector('#phone').value.trim()}`,
      consent:data.get('consent'), _honey:data.get('_honey')
    })});
    const result = await readRegistrationResponse(response);
    if (!response.ok || !result.success || !result.attendee?.number) throw new Error(result.error || 'Registration could not be saved.');
    participantNumberInput.value = result.attendee.number;
    guest = {name:result.attendee.name, email:data.get('Email'), phone:`${country.value} ${document.querySelector('#phone').value.trim()}`, number:result.attendee.number};
    guestFirst.textContent = guest.name.trim().split(/\s+/)[0];
    guestNumber.textContent = guest.number;
    document.querySelector('#invite-number').textContent = guest.number;
    document.querySelector('#invite-guest').textContent = guest.name;
    const note = document.querySelector('#notification-note');
    if (note) note.hidden = Boolean(result.notificationSent);
    form.hidden = true; success.hidden = false;
    success.scrollIntoView({behavior:'smooth', block:'center'});
  } catch (error) {
    button.disabled = false; button.querySelector('span').textContent = 'Reserve my seat';
    alert(error.message || 'We could not send your RSVP just now. Please check your connection and try again.');
  }
});


document.querySelector('#download-invite').addEventListener('click', () => {
  if (!window.jspdf?.jsPDF) { alert('The invitation PDF tool could not load. Please refresh and try again.'); return; }
  const {jsPDF} = window.jspdf;
  const doc = new jsPDF({orientation:'landscape', unit:'mm', format:'a5'});
  const w=210, h=148, panel=71;

  // Soft paper, plum ticket panel, and fine double frame.
  doc.setFillColor(250,247,241); doc.rect(0,0,w,h,'F');
  doc.setFillColor(54,39,64); doc.rect(0,0,panel,h,'F');
  doc.setDrawColor(224,207,226); doc.setLineWidth(.45); doc.roundedRect(5,5,w-10,h-10,2,2,'S');
  doc.setDrawColor(198,160,203); doc.setLineWidth(.35); doc.roundedRect(8,8,panel-16,h-16,1.5,1.5,'S');

  // Abstract orbit and glowing center create a unique, botanical keepsake motif.
  doc.setDrawColor(211,174,216); doc.setLineWidth(.5); doc.ellipse(34,71,25,39,'S');
  doc.setDrawColor(211,174,216); doc.ellipse(34,71,18,34,'S');
  doc.setFillColor(197,151,205); doc.circle(34,61,11,'F');
  doc.setFillColor(226,199,230); doc.circle(29,56,3,'F');
  doc.setTextColor(255,249,255); doc.setFont('helvetica','bold'); doc.setFontSize(7); doc.setCharSpace(1.2); doc.text('HEALING VOICES',15,18); doc.setCharSpace(0);
  doc.setTextColor(225,204,230); doc.setFont('helvetica','normal'); doc.setFontSize(5.5); doc.setCharSpace(1.5); doc.text('WITH ABIKE',15,23); doc.setCharSpace(0);
  doc.setTextColor(255,249,255); doc.setFont('times','normal'); doc.setFontSize(21); doc.text('A space',15,111); doc.text('to be',15,121);
  doc.setTextColor(221,184,226); doc.setFont('times','italic'); doc.setFontSize(21); doc.text('heard.',15,131);
  doc.setTextColor(226,207,228); doc.setFont('helvetica','normal'); doc.setFontSize(5); doc.setCharSpace(1); doc.text('LISTEN  |  CONNECT  |  HEAL',15,140); doc.setCharSpace(0);

  // Editorial invitation typography and the assigned participant number.
  const x=86, right=198;
  doc.setTextColor(137,116,140); doc.setFont('helvetica','bold'); doc.setFontSize(6); doc.setCharSpace(1.3); doc.text('YOUR PERSONAL INVITATION',x,18); doc.setCharSpace(0);
  doc.setDrawColor(220,205,222); doc.setLineWidth(.4); doc.roundedRect(157,11,40,12,2,2,'S');
  doc.setTextColor(118,84,124); doc.setFont('helvetica','bold'); doc.setFontSize(5.5); doc.text('PARTICIPANT NO.',160,16);
  doc.setFontSize(6.5); doc.text(guest.number,160,20);
  doc.setTextColor(58,45,62); doc.setFont('times','normal'); doc.setFontSize(29); doc.text('Healing',x,49);
  doc.setTextColor(151,108,158); doc.setFont('times','italic'); doc.setFontSize(29); doc.text('Voices',x,62);
  doc.setDrawColor(199,151,205); doc.setLineWidth(.7); doc.line(x,69,right,69);
  doc.setFillColor(199,151,205); doc.circle((x+right)/2,69,1.5,'F');
  doc.setTextColor(149,132,153); doc.setFont('helvetica','bold'); doc.setFontSize(5.7); doc.setCharSpace(1.2); doc.text('WITH JOY, WE WELCOME',x,79); doc.setCharSpace(0);
  const nameSize = guest.name.length > 24 ? 14 : guest.name.length > 16 ? 17 : 21;
  doc.setTextColor(78,59,85); doc.setFont('times','italic'); doc.setFontSize(nameSize);
  const nameLines=doc.splitTextToSize(guest.name,108); doc.text(nameLines,x,91);
  const messageY = 91 + (nameLines.length > 1 ? 11 : 7);
  doc.setTextColor(116,105,119); doc.setFont('helvetica','normal'); doc.setFontSize(7.5);
  doc.text('to an evening of stories, connection and the courage to begin again.',x,messageY);
  doc.setDrawColor(226,216,226); doc.line(x,130,right,130);
  doc.setTextColor(153,135,155); doc.setFont('helvetica','bold'); doc.setFontSize(5.5); doc.setCharSpace(1.2); doc.text('COME AS YOU ARE',x,137); doc.setCharSpace(0);
  doc.setFont('helvetica','normal'); doc.text('HV | 2026',right,137,{align:'right'});
  doc.save(`Healing-Voices-${guest.number}.pdf`);
});
document.querySelector('#register-another').addEventListener('click', () => { success.hidden=true; form.hidden=false; form.reset(); country.value='+234'; callingCode.value='+234'; participantNumberInput.value=''; form.querySelector('button[type="submit"]').disabled=false; form.querySelector('button[type="submit"] span').textContent='Reserve my seat'; form.scrollIntoView({behavior:'smooth',block:'center'}); });
