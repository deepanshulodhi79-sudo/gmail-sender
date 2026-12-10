const nodemailer = require('nodemailer');

module.exports = async (req, res) => {
  // Sirf POST request allow karein
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const { gmail, appPassword, to, subject, message } = req.body;

  if (!gmail || !appPassword || !to || !subject || !message) {
    return res.status(400).json({ success: false, error: 'All fields are required.' });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmail,
        pass: appPassword.replace(/\s+/g, ''),
      },
    });

    await transporter.sendMail({
      from: gmail,
      to: to,
      subject: subject,
      text: message,
    });

    return res.status(200).json({ success: true, message: 'Email sent successfully!' });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};
