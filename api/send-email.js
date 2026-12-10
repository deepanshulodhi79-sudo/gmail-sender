const nodemailer = require('nodemailer');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const { gmail, appPassword, to, subject, message } = req.body || {};

  if (!gmail || !appPassword || !to || !subject || !message) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }

  const recipients = String(to)
    .split(/\r?\n/)
    .map((email) => email.trim())
    .filter(Boolean);

  if (recipients.length === 0) {
    return res.status(400).json({ success: false, error: 'Enter at least one recipient on a new line.' });
  }

  if (recipients.length > 20) {
    return res.status(400).json({ success: false, error: 'Maximum 20 recipients allowed at once.' });
  }

  const senderEmail = gmail.trim();
  const displayName = senderEmail.split('@')[0];
  const htmlBody = `<div style="font-family: Arial, sans-serif; font-size: 15px; line-height: 1.5; color: #222;">${escapeHtml(message).replace(/\r?\n/g, '<br>')}</div>`;

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: senderEmail,
        pass: appPassword.replace(/\s+/g, ''),
      },
    });

    for (let i = 0; i < recipients.length; i++) {
      await transporter.sendMail({
        from: `"${displayName}" <${senderEmail}>`,
        replyTo: senderEmail,
        to: recipients[i],
        subject: subject.trim(),
        text: message,
        html: htmlBody,
      });

      if (i < recipients.length - 1) {
        await sleep(500);
      }
    }

    return res.status(200).json({
      success: true,
      message: `Sent ${recipients.length} email(s) successfully!`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};
