const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });
  }

  /**
   * Send welcome email to new user
   */
  async sendWelcomeEmail(email, username) {
    try {
      const mailOptions = {
        from: `"E2E Chat App" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Welcome to E2E Encrypted Chat! 🔐',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                        color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
              .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
              .button { display: inline-block; padding: 12px 30px; background: #667eea; 
                       color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
              .feature { margin: 15px 0; padding: 10px; background: white; border-radius: 5px; }
              .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>🔐 Welcome to E2E Chat!</h1>
                <p>Secure messaging, guaranteed</p>
              </div>
              <div class="content">
                <h2>Hi ${username}! 👋</h2>
                <p>Thank you for joining our end-to-end encrypted chat platform. Your account has been successfully created!</p>
                
                <div class="feature">
                  <h3>✨ What makes us special:</h3>
                  <ul>
                    <li><strong>🔒 End-to-End Encryption:</strong> Your messages are encrypted before leaving your device</li>
                    <li><strong>⚡ Real-time Messaging:</strong> Instant message delivery with WebSocket technology</li>
                    <li><strong>👥 User Presence:</strong> See who's online in real-time</li>
                    <li><strong>📱 Responsive Design:</strong> Works on all devices</li>
                  </ul>
                </div>

                <div class="feature">
                  <h3>🚀 Getting Started:</h3>
                  <ol>
                    <li>Login to your account with your credentials</li>
                    <li>You'll see a list of online users</li>
                    <li>Click on any user to start chatting</li>
                    <li>Your messages are automatically encrypted!</li>
                  </ol>
                </div>

                <p><strong>Account Details:</strong></p>
                <ul>
                  <li>Email: ${email}</li>
                  <li>Username: ${username}</li>
                  <li>Registration Date: ${new Date().toLocaleDateString()}</li>
                </ul>

                <p>Your privacy and security are our top priorities. All messages are encrypted with military-grade AES-256-GCM encryption.</p>
                
                <p>If you have any questions, feel free to reach out to our support team.</p>

                <p>Happy chatting! 💬</p>
                <p><strong>The E2E Chat Team</strong></p>
              </div>
              <div class="footer">
                <p>This email was sent to ${email}</p>
                <p>© ${new Date().getFullYear()} E2E Chat App. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('✅ Welcome email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('❌ Error sending welcome email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(email, resetToken) {
    try {
      const resetUrl = `http://localhost:3000/reset-password?token=${resetToken}`;
      
      const mailOptions = {
        from: `"E2E Chat App" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Password Reset Request 🔑',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: #f44336; color: white; padding: 20px; text-align: center; }
              .content { background: #f9f9f9; padding: 30px; }
              .button { display: inline-block; padding: 12px 30px; background: #667eea; 
                       color: white; text-decoration: none; border-radius: 5px; }
              .warning { background: #fff3cd; padding: 15px; border-left: 4px solid #ffc107; margin: 20px 0; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>🔑 Password Reset Request</h1>
              </div>
              <div class="content">
                <p>We received a request to reset your password.</p>
                <p>Click the button below to reset your password:</p>
                <p style="text-align: center;">
                  <a href="${resetUrl}" class="button">Reset Password</a>
                </p>
                <div class="warning">
                  <strong>⚠️ Security Notice:</strong><br>
                  This link will expire in 1 hour. If you didn't request this reset, please ignore this email.
                </div>
                <p>Or copy and paste this URL into your browser:</p>
                <p style="word-break: break-all;">${resetUrl}</p>
              </div>
            </div>
          </body>
          </html>
        `
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('✅ Password reset email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('❌ Error sending password reset email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Verify email service configuration
   */
  async verifyConnection() {
    try {
      await this.transporter.verify();
      console.log('✅ Email service is ready to send messages');
      return true;
    } catch (error) {
      console.error('❌ Email service configuration error:', error.message);
      console.error('Please check your EMAIL_USER and EMAIL_PASSWORD in .env file');
      return false;
    }
  }
}

module.exports = new EmailService();