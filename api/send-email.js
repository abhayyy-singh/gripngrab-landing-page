/* ============================================================================
   api/send-email.js
   Vercel Serverless Function — Membership Booking Email
   ----------------------------------------------------------------------------
   Called after Razorpay payment success (client-side).
   Sends confirmation email to the customer + notification to Harish.

   ENV VARS required in Vercel dashboard:
     RESEND_API_KEY   → your Resend API key  (re_xxxxxxxxxxxx)
     NOTIFY_EMAIL     → Harish's email for new booking notifications

   POST /api/send-email
   Body (JSON):
     {
       name, email, phone, dob,
       plan, amount, paymentId, orderId
     }
   ============================================================================ */

module.exports = async function handler(req, res) {


  /* ── Only POST allowed ── */
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  /* ── Read + validate body ── */
  const { name, email, phone, dob, plan, amount, paymentId, orderId } = req.body ?? {};

  if (!name || !email || !plan || !paymentId) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  /* ── Guard: Resend key must be set ── */
  const RESEND_API_KEY = process.env.RESEND_API_KEY;
  const NOTIFY_EMAIL   = process.env.NOTIFY_EMAIL ?? 'haristhenics06@gmail.com';

  if (!RESEND_API_KEY || RESEND_API_KEY === 'REPLACE_ME') {
    console.error('RESEND_API_KEY not set in environment variables');
    return res.status(500).json({ error: 'Email service not configured' });
  }

  /* ── Build readable plan label ── */
  const planLabels = {
    monthly:    'Monthly — ₹12,000 (Inclusive of all taxes)',
    quarterly:  'Quarterly — ₹26,000 (Inclusive of all taxes)',
    halfyearly: 'Half Yearly — ₹44,000 (Inclusive of all taxes)',
    yearly:     'Yearly — ₹72,000 (Inclusive of all taxes)',
    trial:      'Trial Class — ₹2,000 (Inclusive of all taxes)',
    'kids-monthly':    'Kids Monthly — ₹6,000 (Inclusive of all taxes)',
    'harish-monthly':  'Train with Haristhenics — Monthly Program (₹18,000, Inclusive of all taxes)',
    'harish-day':      'Train for a Day with Haristhenics — ₹2,000',
    'day-pass':        'Day Pass — ₹1,000 (Inclusive of all taxes)',
  };
  /* class-slot bookings (Classes & Schedule page) send their own readable label, e.g. "Calisthenics — 8:00 AM" */
  const planLabel = planLabels[plan] ?? ((plan === 'class-slot' && req.body.planLabel) ? req.body.planLabel : plan);

  /* ── Extra fields (trial sends location/date/time; membership sends center) ── */
  const center   = req.body.center   ?? '';
  const location = req.body.location ?? center;
  /* class bookings send yyyy-mm-dd; show it as 'Monday, 22 December 2026' */
  const rawDate  = req.body.date     ?? '';
  const date     = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? new Date(rawDate + 'T00:00:00+05:30').toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'Asia/Kolkata' })
    : rawDate;
  const time     = req.body.time     ?? '';
  const className = req.body.className ?? '';

  const bookingDate = new Date().toLocaleDateString('en-IN', {
    day:   '2-digit',
    month: 'long',
    year:  'numeric',
  });


  /* ── Center metadata — addresses + maps links ── */
 const CENTER_META = {
    'Grip&Grab Lajpat Nagar': {
      address:  'B-32, 3rd Floor, opposite Defence Colony, Lajpat Nagar, New Delhi 110024',
      mapsLink: 'https://maps.app.goo.gl/TGhC4Rz3XW65J5s18',
    },
    'Lajpat Nagar': {                                              // ← add karo
      address:  'B-32, 3rd Floor, opposite Defence Colony, Lajpat Nagar, New Delhi 110024',
      mapsLink: 'https://maps.app.goo.gl/TGhC4Rz3XW65J5s18',
    },
    'Grip&Grab Saket': {
      address:  '241, 2nd Floor, Westend Marg, near Garden of Five Senses, Saket, New Delhi 110030',
      mapsLink: 'https://maps.app.goo.gl/agrpCqbk3xc4wn9q7',
    },
    'Saket': {                                                     // ← add karo
      address:  '241, 2nd Floor, Westend Marg, near Garden of Five Senses, Saket, New Delhi 110030',
      mapsLink: 'https://maps.app.goo.gl/agrpCqbk3xc4wn9q7',
    },
  };
  /* Resolve center name from whichever field was sent */
  const centerName    = center || location || '';
  const centerMeta    = CENTER_META[centerName] ?? { address: centerName, mapsLink: 'https://maps.app.goo.gl/J3rfKoqepiDsr1QW9' };
  const centerAddress = centerMeta.address;
  const mapsLink      = centerMeta.mapsLink;
  const isTrial       = plan === 'trial';
  const isHarish      = plan === 'harish-monthly';
  const isDayPass     = plan === 'day-pass';
  const isClassSlot   = plan === 'class-slot';

  /* ── Train with Haristhenics — dedicated confirmation email ── */
  const harishCustomerEmail = {
    from:    'Grip&Grab <noreply@gripandgrab.com>',
    to:      [email],
    subject: `Train with Haristhenics Monthly — Program Confirmed`,
    html: `<div style="font-family:'Segoe UI',sans-serif;background:#f4f7fa;padding:40px 20px;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
  <tr><td style="background:linear-gradient(135deg,#ff6b6b 0%,#f7d794 100%);padding:40px 30px;text-align:center;">
    <h1 style="color:#000;margin:0;font-size:28px;font-weight:700;">Grip&amp;Grab</h1>
    <p style="color:rgba(0,0,0,0.6);margin:8px 0 0;font-size:15px;font-weight:500;">Train with Haristhenics — Registration Confirmed</p>
  </td></tr>
  <tr><td style="padding:40px 40px 20px;">
    <h2 style="color:#1a1a1a;margin:0;font-size:22px;">Hi ${name.split(' ')[0]},</h2>
    <p style="color:#666;margin:15px 0 0;font-size:15px;line-height:1.7;">Your personalized training program at <strong>Grip&amp;Grab</strong> is confirmed. Harish will personally reach out to you to discuss your schedule and goals.</p>
  </td></tr>
  <tr><td style="padding:0 40px 30px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8f9fc;border-radius:12px;border-left:4px solid #ff6b6b;">
      <tr><td style="padding:20px 25px;color:#6b7280;font-size:14px;font-weight:600;">👤 Name</td><td style="padding:20px 25px;color:#1f2937;">${name}</td></tr>
      <tr><td style="padding:20px 25px;color:#6b7280;font-size:14px;font-weight:600;border-top:1px solid #e5e7eb;">📧 Email</td><td style="padding:20px 25px;color:#1f2937;border-top:1px solid #e5e7eb;">${email}</td></tr>
      <tr><td style="padding:20px 25px;color:#6b7280;font-size:14px;font-weight:600;border-top:1px solid #e5e7eb;">📱 Phone</td><td style="padding:20px 25px;color:#1f2937;border-top:1px solid #e5e7eb;">${phone}</td></tr>
      <tr><td style="padding:20px 25px;color:#6b7280;font-size:14px;font-weight:600;border-top:1px solid #e5e7eb;">💰 Amount Paid</td><td style="padding:20px 25px;color:#1f2937;font-weight:700;border-top:1px solid #e5e7eb;">₹${(amount / 100).toLocaleString('en-IN')}</td></tr>
      <tr><td style="padding:20px 25px;color:#6b7280;font-size:14px;font-weight:600;border-top:1px solid #e5e7eb;">📋 Payment ID</td><td style="padding:20px 25px;color:#1f2937;font-family:monospace;font-size:13px;border-top:1px solid #e5e7eb;">${paymentId}</td></tr>
      <tr><td style="padding:20px 25px 25px;color:#6b7280;font-size:14px;font-weight:600;border-top:1px solid #e5e7eb;">📅 Date</td><td style="padding:20px 25px 25px;color:#1f2937;border-top:1px solid #e5e7eb;">${bookingDate}</td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:20px 40px 28px;background:#f8f9fc;border-top:1px solid #e5e7eb;text-align:center;">
    <p style="margin:0;color:#9ca3af;font-size:12px;">Want help? Mail us at <a href="mailto:haristhenics06@gmail.com" style="color:#ff6b6b;text-decoration:none;">haristhenics06@gmail.com</a></p>
  </td></tr>
</table>
</td></tr></table></div>`,
  };

  /* ── Customer confirmation email ── */
  const customerEmail = {
    from:    'Grip&Grab <noreply@gripandgrab.com>',
    to:      [email],
    subject: isTrial
      ? `Your trial class at Grip&Grab is confirmed!`
      : isHarish
        ? `Your Train with Haristhenics program is confirmed!`
        : isDayPass
          ? `Your Day Pass at Grip&Grab is confirmed!`
          : isClassSlot
            ? `Your class at Grip&Grab is confirmed!`
            : `Welcome to Grip&Grab! Your membership is confirmed`,
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${isTrial ? 'Trial Class Confirmed' : isDayPass ? 'Day Pass Confirmed' : isClassSlot ? 'Class Booking Confirmed' : 'Membership Confirmed'} — Grip&amp;Grab</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:'Helvetica Neue',Arial,sans-serif;">
<table width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f4;padding:32px 16px;">
  <tr>
    <td align="center">
      <table width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;">

        <!-- Header -->
        <tr>
          <td style="background:#0a0a0a;padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:bold;letter-spacing:-0.5px;">Grip&amp;Grab</h1>
            <p style="margin:8px 0 0;color:rgba(255,255,255,0.5);font-size:13px;letter-spacing:0.5px;text-transform:uppercase;">Move Better. Live Stronger.</p>
          </td>
        </tr>

        <!-- Confirmed badge -->
        <tr>
          <td style="background:#18181b;padding:20px 40px;text-align:center;border-bottom:1px solid #e5e5e5;">
            <span style="display:inline-block;background:#dcfce7;color:#15803d;font-size:13px;font-weight:600;padding:6px 16px;border-radius:99px;letter-spacing:0.3px;">
              ✓ &nbsp;${isTrial ? 'Booking Confirmed' : isDayPass ? 'Day Pass Confirmed' : isClassSlot ? 'Booking Confirmed' : 'Membership Confirmed'}
            </span>
          </td>
        </tr>

        <!-- Greeting -->
        <tr>
          <td style="padding:36px 40px 0;">
            <p style="margin:0 0 24px;font-size:16px;color:#111111;line-height:1.6;">
              Hi <strong>${name.split(' ')[0]}</strong>,<br><br>
              ${isTrial
                ? 'Your trial class at <strong>Grip&amp;Grab</strong> has been successfully booked. We\'re excited to have you!'
                : isHarish
                  ? 'Your <strong>Train with Haristhenics</strong> program is now confirmed. Harish will personally call you within <strong>5-7 days</strong> to schedule your sessions.'
                  : isDayPass
                    ? `Your <strong>Day Pass</strong> at <strong>Grip&amp;Grab ${centerName}</strong> is confirmed. Walk in anytime during your chosen session on the booked date.`
                    : isClassSlot
                      ? `Your class <strong>${planLabel}</strong> at <strong>${centerName.startsWith('Grip&Grab') ? centerName.replace('Grip&Grab', 'Grip&amp;Grab') : 'Grip&amp;Grab ' + centerName}</strong> is booked. See you at the studio!`
                      : `Your <strong>${planLabel}</strong> membership at <strong>Grip&amp;Grab</strong> is now active. Welcome to the family!`
              }
            </p>
          </td>
        </tr>

        <!-- Booking details box -->
        <tr>
          <td style="padding:0 40px;">
            <table width="100%" cellspacing="0" cellpadding="0" style="background:#f9f9f9;border:1px solid #e5e5e5;border-radius:10px;overflow:hidden;margin-bottom:24px;">

              <!-- Center -->
              <tr>
                <td style="padding:16px 20px;border-bottom:1px solid #e5e5e5;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Center</p>
                  <p style="margin:4px 0 0;font-size:15px;color:#111111;font-weight:600;">${isHarish ? '<a href="https://share.google/fTLnZplyGuiC5yIY8" style="color:#111111;text-decoration:underline;">Grip&amp;Grab Saket</a>' : (centerName || 'Grip&amp;Grab')}</p>
                </td>
              </tr>

              <!-- Address -->
              <tr>
                <td style="padding:16px 20px;border-bottom:1px solid #e5e5e5;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Address</p>
                  <p style="margin:4px 0 0;font-size:14px;color:#333333;line-height:1.5;">${isHarish ? '2nd Floor, Westend Marg, near Garden of Five Senses, Saket, New Delhi 110030' : centerAddress}</p>
                </td>
              </tr>

              ${isClassSlot ? `
              <!-- Class -->
              <tr>
                <td style="padding:16px 20px;border-bottom:1px solid #e5e5e5;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Class</p>
                  <p style="margin:4px 0 0;font-size:15px;color:#111111;font-weight:600;">${className || planLabel}</p>
                </td>
              </tr>` : ''}
              ${(isTrial || isDayPass || isClassSlot) ? `
              <!-- Date -->
              <tr>
                <td style="padding:16px 20px;border-bottom:1px solid #e5e5e5;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Date</p>
                  <p style="margin:4px 0 0;font-size:15px;color:#111111;font-weight:600;">${date}</p>
                </td>
              </tr>
              <!-- Session/Time -->
              <tr>
                <td style="padding:16px 20px;border-bottom:1px solid #e5e5e5;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">${isDayPass ? 'Session' : 'Time Slot'}</p>
                  <p style="margin:4px 0 0;font-size:15px;color:#111111;font-weight:600;">${time}</p>
                </td>
              </tr>` : `
              <!-- Plan -->
              <tr>
                <td style="padding:16px 20px;border-bottom:1px solid #e5e5e5;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Membership Plan</p>
                  <p style="margin:4px 0 0;font-size:15px;color:#111111;font-weight:600;">${planLabel}</p>
                </td>
              </tr>`}

              <!-- Joining Date -->
              <tr>
                <td style="padding:16px 20px;border-bottom:1px solid #e5e5e5;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">${isClassSlot ? 'Booked On' : 'Joining Date'}</p>
                  <p style="margin:4px 0 0;font-size:15px;color:#111111;font-weight:600;">${bookingDate}</p>
                </td>
              </tr>

              <!-- Amount -->
              <tr>
                <td style="padding:16px 20px;border-bottom:1px solid #e5e5e5;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Amount Paid</p>
                  <p style="margin:4px 0 0;font-size:15px;color:#111111;font-weight:600;">₹${(amount / 100).toLocaleString('en-IN')}</p>
                </td>
              </tr>

              <!-- Payment ID -->
              <tr>
                <td style="padding:16px 20px;">
                  <p style="margin:0;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Payment ID</p>
                  <p style="margin:4px 0 0;font-size:13px;color:#555555;font-family:monospace;">${paymentId}</p>
                </td>
              </tr>

            </table>
          </td>
        </tr>

        ${isTrial ? `
        <!-- ₹2,000 redeemable note — trial only -->
        <tr>
          <td style="padding:0 40px;">
            <table width="100%" cellspacing="0" cellpadding="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;margin-bottom:24px;">
              <tr>
                <td style="padding:16px 20px;">
                  <p style="margin:0;font-size:13.5px;color:#92400e;line-height:1.6;">
                    <strong>💡 Note:</strong> Your trial fee of ₹2,000 is fully redeemable against any membership plan you choose.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>` : isClassSlot ? `
        <!-- Class policy note -->
        <tr>
          <td style="padding:0 40px;">
            <table width="100%" cellspacing="0" cellpadding="0" style="background:#fff1f1;border:1px solid #fecaca;border-radius:10px;margin-bottom:24px;">
              <tr>
                <td style="padding:16px 20px;">
                  <p style="margin:0;font-size:13.5px;color:#991b1b;line-height:1.6;">
                    <strong>⚠ Important:</strong> This booking is for <strong>${className || planLabel}</strong> on <strong>${date}</strong> at <strong>${time}</strong> only. It is non-refundable and non-cancellable. Please reach on time.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>` : isDayPass ? `
        <!-- Day pass policy note -->
        <tr>
          <td style="padding:0 40px;">
            <table width="100%" cellspacing="0" cellpadding="0" style="background:#fff1f1;border:1px solid #fecaca;border-radius:10px;margin-bottom:24px;">
              <tr>
                <td style="padding:16px 20px;">
                  <p style="margin:0;font-size:13.5px;color:#991b1b;line-height:1.6;">
                    <strong>⚠ Important:</strong> This day pass is valid <strong>only for ${date}</strong>. It is non-refundable and non-cancellable. Please reach on time.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>` : ''}

        <!-- Help text -->
        <tr>
          <td style="padding:0 40px 28px;">
            <p style="margin:0;font-size:14px;color:#444444;line-height:1.7;">
              ${isTrial
                ? 'See you at the gym! Carry this email as your booking reference.'
                : isClassSlot
                  ? 'See you at the studio! Carry this email as your booking reference. All classes are non-refundable and non-cancellable.'
                : isHarish
                  ? 'Please be patient — Harish will personally reach out to you within 5-7 days to schedule your sessions and discuss your goals.'
                  : isDayPass
                    ? `See you at the gym! Walk in anytime during your session window. Please carry this email as your booking reference.`
                    : 'Our team will be in touch shortly with your onboarding details.'
              }<br><br>
              If you have any questions or need help, feel free to reach out to us on WhatsApp or give us a call — We\'re happy to assist.
            </p>
          </td>
        </tr>

        <!-- CTA buttons — Call + WhatsApp -->
        <tr>
          <td style="padding:0 40px 32px;text-align:center;">
            <table cellspacing="0" cellpadding="0" style="margin:0 auto;">
              <tr>
                <td style="padding-right:12px;">
                  <a href="tel:+918076911812"
                     style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:13px 28px;border-radius:8px;letter-spacing:0.2px;">
                    📞 Call Us
                  </a>
                </td>
                <td>
                  <a href="https://wa.me/918076911812"
                     style="display:inline-block;background:#25d366;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:13px 28px;border-radius:8px;letter-spacing:0.2px;">
                    💬 WhatsApp
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Footer — location + maps -->
        <tr>
          <td style="padding:20px 40px;background:#f9f9f9;border-top:1px solid #e5e5e5;text-align:center;">
            <p style="margin:0;font-size:13px;color:#888888;line-height:1.6;">${centerAddress}</p>
            <a href="${mapsLink}"
               style="display:inline-block;margin-top:10px;font-size:12px;color:#ffffff;background:#0a0a0a;padding:6px 16px;border-radius:6px;text-decoration:none;">
              View on Google Maps →
            </a>
            <p style="margin:16px 0 0;font-size:11px;color:#bbbbbb;">
              © ${new Date().getFullYear()} Grip&amp;Grab · gripandgrab.com
            </p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`,
  };

  /* ── Internal notification to Harish ── */
  const notifyEmail = {
    from:    'Grip&Grab Bookings <noreply@gripandgrab.com>',
    to:      [NOTIFY_EMAIL],
    subject: `New ${plan === 'trial' ? 'Trial Booking' : plan === 'harish-monthly' ? 'Enrollment' : plan === 'day-pass' ? 'Day Pass Booking' : plan === 'class-slot' ? 'Class Booking' : 'Membership'}: ${name} — ${planLabel}`,
    html: `
<div style="font-family:monospace;padding:24px;background:#0a0a0a;color:#fff;max-width:480px;">
  <h2 style="margin:0 0 16px;">${plan === 'class-slot' ? 'New Class Booking' : plan === 'trial' ? 'New Trial Booking' : plan === 'day-pass' ? 'New Day Pass Booking' : plan === 'harish-monthly' ? 'New Enrollment' : 'New Membership Booking'}</h2>
  <table style="width:100%;border-collapse:collapse;font-size:14px;color:#ffffff;">
    <tr><td style="padding:8px 0;color:#aaa;">Name</td><td style="padding:8px 0;font-weight:bold;">${name}</td></tr>
    <tr><td style="padding:8px 0;color:#aaa;">Email</td><td style="padding:8px 0;">${email}</td></tr>
    <tr><td style="padding:8px 0;color:#aaa;">Phone</td><td style="padding:8px 0;">${phone}</td></tr>
    <tr><td style="padding:8px 0;color:#aaa;">DOB</td><td style="padding:8px 0;">${dob ?? '—'}</td></tr>
    <tr><td style="padding:8px 0;color:#aaa;">Plan</td><td style="padding:8px 0;color:#f7d794;font-weight:bold;">${planLabel}</td></tr>
    <tr><td style="padding:8px 0;color:#aaa;">Amount</td><td style="padding:8px 0;">₹${(amount / 100).toLocaleString('en-IN')}</td></tr>
    <tr><td style="padding:8px 0;color:#aaa;">Payment ID</td><td style="padding:8px 0;font-size:12px;">${paymentId}</td></tr>
    <tr><td style="padding:8px 0;color:#aaa;">Order ID</td><td style="padding:8px 0;font-size:12px;">${orderId ?? '—'}</td></tr>
    ${(location || center) ? `<tr><td style="padding:8px 0;color:#aaa;">Center</td><td style="padding:8px 0;">${location || center}</td></tr>` : ''}
    ${plan === 'class-slot' && className ? `<tr><td style="padding:8px 0;color:#aaa;">Class</td><td style="padding:8px 0;font-weight:bold;">${className}</td></tr>` : ''}
    ${date ? `<tr><td style="padding:8px 0;color:#aaa;">${plan === 'class-slot' ? 'Class Date' : 'Date'}</td><td style="padding:8px 0;">${date}</td></tr>` : ''}
    ${time ? `<tr><td style="padding:8px 0;color:#aaa;">Time</td><td style="padding:8px 0;">${time}</td></tr>` : ''}
    <tr><td style="padding:8px 0;color:#aaa;">Booked On</td><td style="padding:8px 0;">${bookingDate}</td></tr>
  </table>
</div>`,
  };

  /* ── Send both emails via Resend ── */
  try {
    const sendMail = async (payload) => {
      const r = await fetch('https://api.resend.com/emails', {
        method:  'POST',
        headers: {
          'Content-Type':  'application/json',
          'Authorization': `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify(payload),
      });
      if (!r.ok) {
        const err = await r.text();
        throw new Error(`Resend error ${r.status}: ${err}`);
      }
      return r.json();
    };

    await sendMail(isHarish ? harishCustomerEmail : customerEmail);
    await sendMail(notifyEmail);

    return res.status(200).json({ success: true });

  } catch (err) {
    console.error('Email send failed:', err.message);
    /* Don't expose internals to client */
    return res.status(500).json({ error: 'Failed to send confirmation email' });
  }
}