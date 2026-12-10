const nodemailer = require('nodemailer');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const { gmail, appPassword, to, subject, message } = req.body || {};

  if (!gmail || !appPassword || !to || !subject || !message) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }

  const recipients = String(to)
    .split(/[\n,]+/)
    .map((email) => email.trim())
    .filter(Boolean);

  if (recipients.length === 0) {
    return res.status(400).json({ success: false, error: 'At least one recipient is required.' });
  }

  if (recipients.length > 20) {
    return res.status(400).json({ success: false, error: 'Maximum 20 recipients allowed at once.' });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmail.trim(),
        pass: appPassword.replace(/\s+/g, ''),
      },
    });

    await transporter.sendMail({
      from: gmail.trim(),
      to: recipients.join(', '),
      subject: subject.trim(),
      text: message,
    });

    return res.status(200).json({ success: true, message: 'Email sent successfully!' });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};
