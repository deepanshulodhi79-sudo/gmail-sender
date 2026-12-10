const nodemailer = require('nodemailer');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function personalize(text, name) {
  return String(text).replace(/\{\{\s*name\s*\}\}/gi, name || 'there');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const { gmail, appPassword, to, subject, message, fromName } = req.body || {};

  if (!gmail || !appPassword || !to || !subject || !message) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }

  // Har line: "email" ya "email, Naam"
  const seen = new Set();
  const recipients = [];
  for (const line of String(to).split(/\r?\n/)) {
    const [emailRaw, ...nameParts] = line.split(',');
    const email = (emailRaw || '').trim();
    if (!email || seen.has(email.toLowerCase())) continue;
    seen.add(email.toLowerCase());
    recipients.push({ email, name: nameParts.join(',').trim() });
  }

  const invalid = recipients.filter((r) => !EMAIL_RE.test(r.email)).map((r) => r.email);
  if (invalid.length) {
    return res.status(400).json({ success: false, error: `Invalid email(s): ${invalid.join(', ')}` });
  }
  if (recipients.length === 0) {
    return res.status(400).json({ success: false, error: 'Enter at least one recipient on a new line.' });
  }
  if (recipients.length > 20) {
    return res.status(400).json({ success: false, error: 'Maximum 20 recipients allowed at once.' });
  }

  const senderEmail = gmail.trim();
  const displayName = (fromName || '').trim() || senderEmail.split('@')[0];

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    pool: true,
    maxConnections: 1,
    auth: {
      user: senderEmail,
      pass: String(appPassword).replace(/\s+/g, ''),
    },
  });

  try {
    await transporter.verify();
  } catch (error) {
    transporter.close();
    return res.status(401).json({
      success: false,
      error: `Gmail login failed: ${error.message}. App Password aur 2-Step Verification check karein.`,
    });
  }

  const unsubscribeText =
    `\n\n--\nAgar aap ye mails nahi chahte, to bas is mail ka reply karke "unsubscribe" likh dein.`;

  const results = [];

  for (let i = 0; i < recipients.length; i++) {
    const { email, name } = recipients[i];

    const personalSubject = personalize(subject.trim(), name);
    const personalText = personalize(message, name) + unsubscribeText;
    const personalHtml = `<div style="font-family: Arial, sans-serif; font-size: 15px; line-height: 1.5; color: #222;">${escapeHtml(personalText).replace(/\r?\n/g, '<br>')}</div>`;

    try {
      const info = await transporter.sendMail({
        from: `"${displayName}" <${senderEmail}>`,
        replyTo: senderEmail,
        to: name ? `"${name.replace(/"/g, '')}" <${email}>` : email,
        subject: personalSubject,
        text: personalText,
        html: personalHtml,
        headers: {
          'List-Unsubscribe': `<mailto:${senderEmail}?subject=unsubscribe>`,
        },
      });

      results.push({
        to: email,
        ok: !!(info.accepted && info.accepted.length),
        messageId: info.messageId,
        rejected: info.rejected,
      });
    } catch (error) {
      results.push({ to: email, ok: false, error: error.message });
    }

    if (i < recipients.length - 1) {
      await sleep(4000);
    }
  }

  transporter.close();

  const sent = results.filter((r) => r.ok).length;
  const failed = results.length - sent;

  return res.status(failed === results.length ? 500 : 200).json({
    success: sent > 0,
    message: `Sent ${sent} of ${results.length} email(s).${failed ? ` ${failed} failed.` : ''}`,
    results,
  });
};
