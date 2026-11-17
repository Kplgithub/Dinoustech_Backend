const nodemailer = require("nodemailer");

/**
 * Service to send emails using Gmail SMTP via Nodemailer.
 */
const sendEmail = async ({ to, subject, text, html, attachments, fromName, replyTo }) => {
  try {
    // Create a transporter using Gmail service
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.SMTP_GMAIL_USER,
        pass: process.env.SMTP_GMAIL_PASS,
      },
    });

    const mailOptions = {
      from: `"${fromName || "Employee Portal"}" <${process.env.SMTP_GMAIL_USER}>`,
      to,
      subject,
      text,
      html,
    };
    if (attachments && attachments.length) mailOptions.attachments = attachments;
    if (replyTo) mailOptions.replyTo = replyTo;

    const info = await transporter.sendMail(mailOptions);
    console.log("Email sent successfully: %s", info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("Error sending email via Nodemailer:", error);
    return { success: false, error: error.message };
  }
};

module.exports = { sendEmail };
