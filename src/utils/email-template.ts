export function generateOtpEmailVerificationBody(otp: string): string {
  return `
    <html>
      <body>
        <h2>Equipment Daddy Email Verification</h2>
        <p>Hello,</p>
        <p>Thank you for joining Equipment Daddy! To complete your registration, please verify your email address by entering the following One-Time Password (OTP):</p>
        <h3>Your OTP Code: <b>${otp}</b></h3>
        <p>This code is valid for a limited time. If you did not sign up for Equipment Daddy, please ignore this email.</p>
        <br />
        <p>Welcome aboard!</p>
        <p><b>The Equipment Daddy Team</b></p>
      </body>
    </html>
  `;
}

export function generateOtpEmailBody(otp: string): string {
  return `
      <html>
        <body>
          <h2>Equipment Daddy One-Time Password Reset</h2>
          <p>We received a request to reset your password. To proceed, please use the One-Time Password (OTP) provided below:</p>
          <h3>Your OTP code: <b>${otp}</b></h3>
          <p>This code is valid for a limited time. If you did not request a password reset, please disregard this email. Your account is secure.</p>
          <br />
          <p>Thank you!</p>
        </body>
      </html>
    `;
}

export type InvoiceEmailPayload = {
  invoiceNumber: string;
  dueDate: string;
  amountDue: string;
  customerName: string;
  invoiceUrl: string;
};
export function generateInvoicePaymentReminder(payload: InvoiceEmailPayload) {
  return `
    <html>
      <body>
        <h2>Payment Reminder for Invoice #${payload.invoiceNumber}</h2>
        <p>Dear ${payload.customerName},</p>
        <p>We hope this message finds you well. This is a friendly reminder that your payment for invoice <b>#${payload.invoiceNumber}</b>, amounting to <b>${payload.amountDue}</b>, is due on <b>${payload.dueDate}</b>.</p>
        <p>To view and pay your invoice, please click the button below:</p>
        <p>
          <a href="${payload.invoiceUrl}" style="
            display: inline-block;
            padding: 10px 20px;
            font-size: 16px;
            color: #ffffff;
            background-color: #6666FF;
            text-decoration: none;
            border-radius: 5px;
          ">View and Pay Now</a>
        </p>
        <p>If you have already made the payment, please disregard this notice.</p>
        <p>If you have any questions or need assistance, feel free to contact our support team.</p>
        <br />
        <p>Thank you for your business!</p>
        <p><b>The Equipment Daddy Team</b></p>
      </body>
    </html>
  `;
}

export const generateTechnicianApprovalEmail = (technicianName: string) => {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #333;">Congratulations! Your Account Has Been Approved</h2>
      <p style="color: #666; font-size: 16px;">Dear ${technicianName},</p>
      <p style="color: #666; font-size: 16px;">
        We're pleased to inform you that your technician account has been approved by our admin team. 
        You can now start accepting jobs and providing your services through our platform.
      </p>
      <p style="color: #666; font-size: 16px;">
        Please log in to your account to:
        <ul style="color: #666; font-size: 16px;">
          <li>Update your availability</li>
          <li>Set your service areas</li>
          <li>View and accept job requests</li>
        </ul>
      </p>
      <p style="color: #666; font-size: 16px;">
        Thank you for choosing to be part of our platform. We look forward to a successful partnership!
      </p>
      <p style="color: #666; font-size: 16px;">Best regards,<br><b>The Equipment Daddy Team</b></p>
    </div>
  `;
};
