const nodemailer = require('nodemailer');

let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return transporter;
}

/**
 * Sends a status-change email to the customer. Failures are logged but never
 * thrown - a broken SMTP config should not block an order status update.
 */
async function sendStatusEmail({ to, orderNumber, status, note }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`[notify] SMTP not configured - skipped email to ${to} (order ${orderNumber}: ${status})`);
    return;
  }
  try {
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject: `Order ${orderNumber} - ${status}`,
      text: `Your order ${orderNumber} status is now: ${status}.${note ? `\n\nNote: ${note}` : ''}`,
      html: `<p>Your order <b>${orderNumber}</b> status is now: <b>${status}</b>.</p>${
        note ? `<p>Note: ${note}</p>` : ''
      }`,
    });
  } catch (err) {
    console.error(`[notify] Failed to send email to ${to}:`, err.message);
  }
}

module.exports = { sendStatusEmail };
