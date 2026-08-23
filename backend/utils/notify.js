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

/**
 * SMS notification via any free-tier HTTP SMS gateway (Fast2SMS, Twilio trial, etc).
 * Kept provider-agnostic: set SMS_API_URL / SMS_API_KEY / SMS_SENDER_ID in .env.
 * Uses Node's built-in fetch (Node 18+) so no extra dependency is needed.
 * Failures are logged, never thrown - a broken SMS provider must not block a status update.
 */
async function sendStatusSMS({ to, orderNumber, status }) {
  if (!to || !process.env.SMS_API_URL || !process.env.SMS_API_KEY) {
    console.log(`[notify] SMS not configured - skipped SMS to ${to || 'unknown'} (order ${orderNumber}: ${status})`);
    return;
  }
  try {
    const message = `Order ${orderNumber}: ${status}`;
    await fetch(process.env.SMS_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.SMS_API_KEY}`,
      },
      body: JSON.stringify({
        to,
        sender_id: process.env.SMS_SENDER_ID || 'DLVRTR',
        message,
      }),
    });
  } catch (err) {
    console.error(`[notify] Failed to send SMS to ${to}:`, err.message);
  }
}

module.exports = { sendStatusEmail, sendStatusSMS };
