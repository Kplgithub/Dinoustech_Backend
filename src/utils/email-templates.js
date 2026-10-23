/**
 * Generates an attractive HTML template for the OTP email.
 * @param {string} otp - The 4 or 6-digit OTP code.
 * @returns {string} - The HTML string.
 */
const otpTemplate = (otp) => {
  return `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 500px; margin: auto; padding: 40px; background-color: #f9fafb; border-radius: 16px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #0F172A; margin: 0; font-size: 28px; letter-spacing: -1px;">DinousTech</h1>
        <p style="color: #64748B; margin-top: 5px; font-size: 14px; font-weight: 500;">Employee Engagement Portal</p>
      </div>
      
      <div style="background-color: #ffffff; padding: 40px; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05); border: 1px solid #e2e8f0;">
        <h2 style="color: #1E293B; margin-top: 0; text-align: center; font-size: 22px;">Verify your account</h2>
        <p style="color: #475569; text-align: center; line-height: 1.6; font-size: 15px;">
          Please use the following verification code to reset your password. This code is valid for <strong style="color: #EF4444;">10 minutes</strong>.
        </p>
        
        <div style="background-color: #F8FAFC; border-radius: 12px; padding: 24px; text-align: center; margin: 32px 0; border: 1px dashed #cbd5e1;">
          <span style="font-size: 42px; font-weight: 800; letter-spacing: 12px; color: #2563EB; font-family: 'Courier New', Courier, monospace;">${otp}</span>
        </div>
        
        <p style="color: #94A3B8; font-size: 13px; text-align: center; margin-bottom: 0; line-height: 1.5;">
          If you didn't request this password reset, you can safely ignore this email or contact support if you have concerns.
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 30px; color: #94A3B8; font-size: 12px;">
        &copy; ${new Date().getFullYear()} DinousTech. All rights reserved.
      </div>
    </div>
  `;
};

module.exports = { otpTemplate };
