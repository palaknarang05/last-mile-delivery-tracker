const nodemailer = require('nodemailer');

const sendStatusEmail = async (options = {}) => {
  try {
    if (!process.env.EMAIL_USER || process.env.EMAIL_USER.includes('<')) {
      console.log(`[MOCK EMAIL] To: ${options.email || 'Customer'} | Subject: ${options.subject || 'Update'}`);
      console.log(`[MOCK EMAIL] Message: ${options.message || 'Status updated'}`);
      return; 
    }

    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_SERVICE,
      port: process.env.EMAIL_PORT,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Delivery Tracker" <${process.env.EMAIL_USER}>`,
      to: options.email,
      subject: options.subject,
      text: options.message,
    });
    console.log('Email sent successfully');
  } catch (error) {
    console.error('Email notification failed, but system will continue:', error.message);
  }
};

const sendStatusSMS = async (options = {}) => {
  try {
    console.log(`[MOCK SMS] Phone: ${options.phone || 'Customer'} | Message: ${options.message || 'Status updated'}`);
  } catch (error) {
    console.error('SMS notification failed, but system will continue:', error.message);
  }
};

// Export both functions cleanly so destructuring in orders.js never fails
module.exports = {
  sendStatusEmail,
  sendStatusSMS,
  sendSMS: sendStatusSMS // Alias just in case it looks for sendSMS too
};