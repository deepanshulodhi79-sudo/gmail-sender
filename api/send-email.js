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
      pool: true,
      auth: {
        user: gmail.trim(),
        pass: appPassword.replace(/\s+/g, ''),
      },
    });

    for (const recipient of recipients) {
      await transporter.sendMail({
        from: gmail.trim(),
        to: recipient,
        subject: subject.trim(),
        text: message,
      });
    }

    transporter.close();

    return res.status(200).json({
      success: true,
      message: `Sent ${recipients.length} email(s) successfully!`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};
