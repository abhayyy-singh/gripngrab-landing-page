/* ============================================================================
   class-schedule.js — Grip & Grab (new-design preview only)
   Fixed-schedule class slot booking. Brand-new flow, separate from Day Pass.
   Self-contained IIFE. Drop this file after daypass.js in HTML.
   Triggers on any element with: data-class-schedule-trigger
   ============================================================================ */

(function () {
  'use strict';

  const CONFIG = {
    razorpay: {
      keyId:       'rzp_live_ShEMzudk4Y6hrO',
      amount:      100000,
      currency:    'INR',
      name:        'Grip&Grab',
      description: 'Class Slot Booking',
      image:       '',
      theme: { color: '#111111' },
    },
    sheets: {
      url: 'https://script.google.com/macros/s/AKfycbyZHDnLUtQtCL5rkP8VCS4qvfv0lNP5uto-DEWvhVcIu3T1ndd-XSmk6ZP6RgUJPmbIuQ/exec',
    },
  };

  // Real schedule (Lajpat Nagar, from user).
  const LAJPAT_WEEK = {
    monday:    [['7:30 AM', 'Cross-Fit / HIIT'], ['10:00 AM', 'Booty & Legs Toning'], ['4:00 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Shred Body Workout']],
    tuesday:   [['7:30 AM', 'Legs & Core'], ['10:00 AM', 'Body Toning'], ['4:00 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Booty & Legs Toning']],
    wednesday: [['7:30 AM', 'Calisthenics'], ['10:00 AM', 'Yoga / Mobility'], ['4:00 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Yoga / Mobility']],
    thursday:  [['7:30 AM', 'Yoga / Mobility'], ['10:00 AM', 'Calisthenics'], ['4:00 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Calisthenics']],
    friday:    [['7:30 AM', 'Push & Pull'], ['10:00 AM', 'Booty & Legs Toning'], ['4:00 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Cross-Fit / HIIT']],
    saturday:  [['8:00 AM', 'Pain Management / Recovery'], ['10:00 AM', 'Calisthenics'], ['4:00 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Calisthenics & Core']],
    sunday:    [],
  };

  // Real Saket schedule (from the Saket schedule post). Saturday evening is closed.
  const SAKET_WEEK = {
    monday:    [['8:00 AM', 'Hyrox'], ['9:00 AM', 'Booty & Legs Toning'], ['5:30 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Upper Body Shred']],
    tuesday:   [['8:00 AM', 'Calisthenics'], ['9:00 AM', 'Upper Body Shred'], ['5:30 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'HIIT']],
    wednesday: [['8:00 AM', 'Booty & Legs Toning'], ['9:00 AM', 'Legs Crusher'], ['5:30 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Booty & Legs Toning']],
    thursday:  [['8:00 AM', 'Shred Body Workout'], ['9:00 AM', 'Calisthenics'], ['5:30 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Calisthenics & Core']],
    friday:    [['8:00 AM', 'Legs & Core'], ['9:00 AM', 'HIIT'], ['5:30 PM', 'Pain Management / Senior Citizens'], ['7:30 PM', 'Legs Crusher']],
    saturday:  [['8:00 AM', 'Calisthenics'], ['9:00 AM', 'Calisthenics']],
    sunday:    [],
  };

  const CENTER_SCHEDULES = { 'Lajpat Nagar': LAJPAT_WEEK, 'Saket': SAKET_WEEK };

  const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

  // Exposed read-only so the Classes & Schedule page can render the same
  // data without duplicating it. Does not affect the booking flow below.
  window.GNG_SCHEDULES = { centers: CENTER_SCHEDULES, dayKeys: DAY_KEYS };

  let modalEl         = null;
  let isOpen          = false;
  let selectedCenter  = null;
  let selectedDateKey = null; // yyyy-mm-dd
  let selectedClass   = null; // [time, name]
  let directMode      = false;
  let activeGroup     = null; // key of GROUPS, or null for every class

  // Experience tiles on the home page map to these classes.
  const GROUPS = {
    calisthenics: { label: 'Calisthenics',                 names: ['Calisthenics', 'Calisthenics & Core'] },
    hiit:         { label: 'HIIT & Hyrox',                 names: ['Cross-Fit / HIIT', 'HIIT', 'Hyrox'] },
    strength:     { label: 'Strength & Shred',             names: ['Shred Body Workout', 'Upper Body Shred', 'Push & Pull'] },
    toning:       { label: 'Legs, Booty & Toning',         names: ['Booty & Legs Toning', 'Body Toning', 'Legs & Core', 'Legs Crusher'] },
    pain:         { label: 'Yoga & Pain Management',       names: ['Pain Management / Senior Citizens', 'Pain Management / Recovery', 'Yoga / Mobility'] },
  };

  function scheduleFor(center, dayKey) {
    const all = CENTER_SCHEDULES[center][dayKey] || [];
    if (!activeGroup || !GROUPS[activeGroup]) return all;
    return all.filter(function (c) { return GROUPS[activeGroup].names.indexOf(c[1]) !== -1; });
  }

  function init() {
    injectModal();
    bindTriggers();
  }

  function injectModal() {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
    <div class="cs-overlay" id="csOverlay" style="display:none;">
      <div class="cs-modal" role="dialog" aria-modal="true" aria-label="Book a session">
        <button class="cs-close" id="csClose" type="button" aria-label="Close">&times;</button>

        <!-- STEP 1: Center -->
        <div id="csStepCenter">
          <h3 class="cs-title" id="csCenterTitle">Book a Session</h3>
          <p class="cs-sub">Fixed-schedule classes. &#8377;1,000 per class, inclusive of all taxes.</p>
          <div class="cs-center-cards">
            <div class="cs-center-card" data-center="Lajpat Nagar" tabindex="0" role="button"><svg class="cs-pin" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>Grip&amp;Grab Lajpat Nagar</div>
            <div class="cs-center-card" data-center="Saket" tabindex="0" role="button"><svg class="cs-pin" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>Grip&amp;Grab Saket</div>
          </div>
          <a class="cs-schedule-link" id="csScheduleLink" href="classes-schedule.html">See classes &amp; schedule</a>
        </div>

        <!-- STEP 2: Date -->
        <div id="csStepDate" style="display:none;">
          <button class="cs-back-link" id="csBackFromDate" type="button">&larr; Change center</button>
          <h3 class="cs-title" id="csDateTitle">Pick a date</h3>
          <div class="cs-date-row" id="csDateRow"></div>
        </div>

        <!-- STEP 3: Classes for that day -->
        <div id="csStepClasses" style="display:none;">
          <button class="cs-back-link" id="csBackFromClasses" type="button">&larr; Change center</button>
          <h3 class="cs-title" id="csClassesTitle">Classes</h3>
          <div class="cs-date-row cs-date-row--strip" id="csDateRowTop"></div>
          <div class="cs-class-list" id="csClassList"></div>
          <p class="cs-closed-note" id="csClosedNote" style="display:none;">Closed on this day. Pick another date.</p>
        </div>

        <!-- STEP 4: Form -->
        <div id="csStepForm" style="display:none;">
          <button class="cs-back-link" id="csBackFromForm" type="button">&larr; Change class</button>
          <h3 class="cs-title">Your details</h3>
          <p class="cs-sub" id="csSummary"></p>
          <form id="csForm">
            <div class="cs-group"><label for="csName">Full Name <span>*</span></label><input type="text" id="csName" name="name" placeholder="Your full name" required autocomplete="name" minlength="2"></div>
            <div class="cs-group"><label for="csEmail">Email Address <span>*</span></label><input type="email" id="csEmail" name="email" placeholder="your@email.com" required autocomplete="email"></div>
            <div class="cs-group"><label for="csPhone">Phone Number <span>*</span></label><input type="tel" id="csPhone" name="phone" placeholder="10-digit mobile number" required autocomplete="tel" pattern="[0-9]{10}" maxlength="10"></div>
            <button type="submit" class="cs-submit">Pay &#8377;1,000 &amp; Book Slot</button>
          </form>
        </div>

        <!-- STEP 5: Success / Error -->
        <div id="csStepSuccess" class="cs-success" style="display:none;">
          <h3 class="cs-title">You're booked!</h3>
          <p class="cs-sub">Confirmation sent to your email. See you at the studio.</p>
        </div>
        <div id="csStepError" class="cs-error" style="display:none;">
          <h3 class="cs-title">Payment failed</h3>
          <p class="cs-sub">Nothing was charged. Please try again.</p>
          <button class="cs-submit" id="csRetry" type="button">Try Again</button>
        </div>
      </div>
    </div>
    <style>
      .cs-overlay{position:fixed;inset:0;z-index:10003;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,0.6);}
      @media(min-width:560px){.cs-overlay{align-items:center;}}
      .cs-modal{position:relative;width:100%;max-width:460px;max-height:90vh;overflow-y:auto;background:#111;border:1px solid rgba(255,255,255,0.1);border-radius:20px 20px 0 0;padding:28px 22px 24px;color:#fff;font-family:inherit;}
      @media(min-width:560px){.cs-modal{border-radius:20px;}}
      .cs-close{position:absolute;top:8px;right:14px;background:rgba(255,255,255,0.08);border:none;cursor:pointer;color:#f0f0f0;width:36px;height:36px;border-radius:50%;font-size:20px;line-height:1;}
      .cs-title{font-size:20px;font-weight:700;margin:0 0 6px;}
      .cs-sub{font-size:13px;color:rgba(255,255,255,0.6);margin:0 0 16px;}
      .cs-center-cards{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
      .cs-pin{display:block;margin:0 auto 8px;}
      .cs-schedule-link{display:block;margin-top:16px;text-align:center;color:#fff;font-size:14px;text-decoration:underline;text-underline-offset:3px;}
      .cs-center-card{background:rgba(255,255,255,0.04);border:1.5px solid rgba(255,255,255,0.1);border-radius:16px;padding:20px 14px;cursor:pointer;text-align:center;font-size:14px;font-weight:600;}
      .cs-center-card:hover,.cs-center-card--selected{border-color:#fff;background:rgba(255,255,255,0.08);}
      .cs-back-link{background:none;border:none;color:rgba(255,255,255,0.5);font-size:13px;cursor:pointer;padding:0 0 14px;}
      .cs-date-row{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px;}
      .cs-date-pill{flex:0 0 auto;min-width:64px;background:rgba(255,255,255,0.04);border:1.5px solid rgba(255,255,255,0.1);border-radius:14px;padding:10px 8px;text-align:center;cursor:pointer;}
      .cs-date-pill--selected{border-color:#fff;background:rgba(255,255,255,0.1);}
      .cs-date-pill--closed{opacity:0.35;cursor:not-allowed;}
      .cs-date-pill .d{font-size:11px;color:rgba(255,255,255,0.5);display:block;}
      .cs-date-pill .n{font-size:16px;font-weight:700;display:block;}
      .cs-class-list{display:flex;flex-direction:column;gap:10px;}
      .cs-class-card{display:flex;justify-content:space-between;align-items:center;gap:10px;background:rgba(255,255,255,0.04);border:1.5px solid rgba(255,255,255,0.1);border-radius:14px;padding:14px 16px;cursor:pointer;}
      .cs-class-card:hover,.cs-class-card--selected{border-color:#fff;background:rgba(255,255,255,0.08);}
      .cs-class-card .t{font-size:13px;color:rgba(255,255,255,0.55);}
      .cs-class-card .n{font-size:15px;font-weight:600;}
      .cs-class-card .p{font-size:13px;color:rgba(255,255,255,0.7);white-space:nowrap;}
      .cs-date-row--strip{margin:4px 0 14px;}
      .cs-skel{height:62px;border-radius:14px;background:linear-gradient(90deg,rgba(255,255,255,0.05) 25%,rgba(255,255,255,0.12) 50%,rgba(255,255,255,0.05) 75%);background-size:200% 100%;animation:csShim 1s linear infinite;}
      @keyframes csShim{to{background-position:-200% 0;}}
      @media(prefers-reduced-motion:reduce){.cs-skel{animation:none;}}
      .cs-closed-note{font-size:13px;color:rgba(255,255,255,0.6);text-align:center;padding:20px 0;}
      .cs-group{margin-bottom:14px;}
      .cs-group label{display:block;font-size:12px;color:rgba(255,255,255,0.55);margin-bottom:6px;}
      .cs-group input{width:100%;background:rgba(255,255,255,0.05);border:1.5px solid rgba(255,255,255,0.12);border-radius:10px;padding:12px;color:#fff;font-size:14px;}
      .cs-group input:focus{outline:none;border-color:#fff;}
      .cs-submit{width:100%;padding:16px;background:#fff;color:#000;border:none;border-radius:14px;font-size:16px;font-weight:700;cursor:pointer;margin-top:4px;}
      .cs-success,.cs-error{text-align:center;padding:24px 0 12px;}
    </style>`;
    document.body.appendChild(wrap);
    modalEl = document.getElementById('csOverlay');
    bindModalEvents();
  }

  function bindTriggers() {
    document.addEventListener('click', function (e) {
      const el = e.target.closest && e.target.closest('[data-class-schedule-trigger]');
      if (!el) return;
      e.preventDefault();
      if (el.dataset.csTime) openDirect(el.dataset.csCenter, el.dataset.csDay, el.dataset.csTime, el.dataset.csName);
      else open(el.dataset.csGroup || null);
    });
  }

  function localKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function startsAt(d, time) {
    const m = /(\d+):(\d+)\s*(AM|PM)/i.exec(time);
    let hr = parseInt(m[1], 10) % 12; if (m[3].toUpperCase() === 'PM') hr += 12;
    const t = new Date(d); t.setHours(hr, parseInt(m[2], 10), 0, 0); return t;
  }

  // Tapped a class on the schedule page: skip straight to the details form for its next date.
  function openDirect(center, dayKey, time, name) {
    const now = new Date();
    let when = null;
    for (let i = 0; i < 14 && !when; i++) {
      const d = new Date(now); d.setDate(now.getDate() + i);
      if (DAY_KEYS[d.getDay()] === dayKey && startsAt(d, time) > now) when = d;
    }
    if (!when) return open();
    directMode = true;
    selectedCenter = center; selectedClass = [time, name]; selectedDateKey = localKey(when);
    document.getElementById('csSummary').innerHTML =
      '<b>' + name + '</b><br>' + when.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }) +
      ' &middot; ' + time + '<br>Grip&amp;Grab ' + center + ' &middot; &#8377;1,000';
    document.getElementById('csBackFromForm').textContent = '\u2190 Cancel';
    showStep('form');
    modalEl.style.display = 'flex';
    isOpen = true;
  }

  function open(group) {
    directMode = false;
    activeGroup = group || null;
    document.getElementById('csCenterTitle').textContent = (activeGroup && GROUPS[activeGroup]) ? 'Book ' + GROUPS[activeGroup].label : 'Book a Class';
    document.getElementById('csBackFromForm').textContent = '\u2190 Change class';
    selectedCenter = null; selectedDateKey = null; selectedClass = null;
    showStep('center');
    modalEl.style.display = 'flex';
    isOpen = true;
  }
  function close() {
    modalEl.style.display = 'none';
    isOpen = false;
  }

  function showStep(step) {
    ['center', 'date', 'classes', 'form'].forEach(function (s) {
      document.getElementById('csStep' + s[0].toUpperCase() + s.slice(1)).style.display = s === step ? 'block' : 'none';
    });
    document.getElementById('csStepSuccess').style.display = step === 'success' ? 'block' : 'none';
    document.getElementById('csStepError').style.display   = step === 'error'   ? 'block' : 'none';
  }

  function bindModalEvents() {
    document.getElementById('csClose').addEventListener('click', close);
    document.getElementById('csScheduleLink').addEventListener('click', function (e) {
      const sched = document.getElementById('schedule');
      if (!sched) return;
      e.preventDefault(); close(); sched.scrollIntoView({ behavior: 'smooth' });
    });
    modalEl.addEventListener('click', function (e) { if (e.target === modalEl) close(); });

    document.querySelectorAll('.cs-center-card').forEach(function (card) {
      card.addEventListener('click', function () { onCenterSelect(card.dataset.center); });
    });

    document.getElementById('csBackFromDate').addEventListener('click', function () { showStep('center'); });
    document.getElementById('csBackFromClasses').addEventListener('click', function () { showStep('center'); });
    document.getElementById('csBackFromForm').addEventListener('click', function () { if (directMode) close(); else showStep('classes'); });

    document.getElementById('csForm').addEventListener('submit', onSubmit);
    document.getElementById('csRetry').addEventListener('click', function () { showStep('form'); });
  }

  function onCenterSelect(center) {
    selectedCenter = center;
    document.querySelectorAll('.cs-center-card').forEach(function (c) {
      c.classList.toggle('cs-center-card--selected', c.dataset.center === center);
    });
    document.getElementById('csDateTitle').textContent = 'Pick a date — ' + center;
    renderDates();
    showStep('date');
  }

  function renderDates() { buildDateRow(document.getElementById('csDateRow')); }

  function buildDateRow(row) {
    row.innerHTML = '';
    const today = new Date();
    for (let i = 0; i < 10; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const dayKey = DAY_KEYS[d.getDay()];
      const schedule = scheduleFor(selectedCenter, dayKey);
      const closed = schedule.length === 0;
      const key = localKey(d);
      const pill = document.createElement('div');
      pill.className = 'cs-date-pill' + (closed ? ' cs-date-pill--closed' : '') + (key === selectedDateKey ? ' cs-date-pill--selected' : '');
      pill.innerHTML = '<span class="d">' + d.toLocaleDateString('en-IN', { weekday: 'short' }) + '</span><span class="n">' + d.getDate() + '</span>';
      pill.dataset.key = key;
      pill.dataset.dayKey = dayKey;
      if (!closed) {
        pill.addEventListener('click', function () { onDateSelect(key, dayKey); });
      }
      row.appendChild(pill);
    }
  }

  let skelTimer = null;
  function onDateSelect(key, dayKey) {
    selectedDateKey = key;
    document.getElementById('csClassesTitle').textContent =
      dayKey.charAt(0).toUpperCase() + dayKey.slice(1) + ' — ' + selectedCenter;
    const top = document.getElementById('csDateRowTop');
    buildDateRow(top);
    const sel = top.querySelector('.cs-date-pill--selected');
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ inline: 'center', block: 'nearest' });
    showStep('classes');
    // quick skeleton while the new day's classes appear
    const list = document.getElementById('csClassList');
    document.getElementById('csClosedNote').style.display = 'none';
    list.innerHTML = '<div class="cs-skel"></div><div class="cs-skel"></div><div class="cs-skel"></div>';
    clearTimeout(skelTimer);
    skelTimer = setTimeout(function () { renderClasses(dayKey); }, 250);
  }

  function renderClasses(dayKey) {
    const list = document.getElementById('csClassList');
    const note = document.getElementById('csClosedNote');
    const schedule = scheduleFor(selectedCenter, dayKey);
    list.innerHTML = '';
    note.style.display = schedule.length === 0 ? 'block' : 'none';
    schedule.forEach(function (cls) {
      const card = document.createElement('div');
      card.className = 'cs-class-card';
      card.innerHTML =
        '<div><span class="n">' + cls[1] + '</span><br><span class="t">' + cls[0] + '</span></div>' +
        '<span class="p">&#8377;1,000</span>';
      card.addEventListener('click', function () {
        selectedClass = cls;
        document.querySelectorAll('.cs-class-card').forEach(function (c) { c.classList.remove('cs-class-card--selected'); });
        card.classList.add('cs-class-card--selected');
        document.getElementById('csSummary').textContent =
          selectedCenter + ' &middot; ' + cls[0] + ' &middot; ' + cls[1];
        document.getElementById('csSummary').innerHTML =
          selectedCenter + ' &middot; ' + cls[0] + ' &middot; ' + cls[1];
        showStep('form');
      });
      list.appendChild(card);
    });
  }

  function onSubmit(e) {
    e.preventDefault();
    const formData = {
      name:  document.getElementById('csName').value.trim(),
      email: document.getElementById('csEmail').value.trim(),
      phone: document.getElementById('csPhone').value.trim(),
    };
    openRazorpay(formData);
  }

  function openRazorpay(formData) {
    if (typeof Razorpay === 'undefined') { showStep('error'); return; }
    const planLabel = selectedClass[1] + ' — ' + selectedClass[0];
    const rzp = new Razorpay({
      key:         CONFIG.razorpay.keyId,
      amount:      CONFIG.razorpay.amount,
      currency:    CONFIG.razorpay.currency,
      name:        CONFIG.razorpay.name,
      description: planLabel,
      image:       CONFIG.razorpay.image,
      theme:       CONFIG.razorpay.theme,
      prefill:     { name: formData.name, email: formData.email, contact: formData.phone },
      notes: {
        plan: 'class-slot', planLabel: planLabel,
        center: 'Grip&Grab ' + selectedCenter,
        date: selectedDateKey, time: selectedClass[0], className: selectedClass[1],
        customerName: formData.name,
      },
      handler: function (response) {
        showStep('success');
        window.GNG && window.GNG.saveEnrollment && window.GNG.saveEnrollment({
          name: formData.name, email: formData.email, phone: formData.phone,
          center: 'Grip&Grab ' + selectedCenter, plan: 'class-slot', planLabel: planLabel,
          amount: CONFIG.razorpay.amount / 100,
          date: selectedDateKey, time: selectedClass[0],
          paymentId: response && response.razorpay_payment_id,
          orderId: response && response.razorpay_order_id,
        });
      },
      modal: { ondismiss: function () {} },
    });
    rzp.on('payment.failed', function () { showStep('error'); });
    rzp.open();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
