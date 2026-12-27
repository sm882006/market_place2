import nodemailer from 'nodemailer';
import User from '../models/User.js';
import { isSignupEmailConfigured } from './signupEmail.js';
import { logger } from './logger.js';

const createTransporter = () => {
  const isGmail =
    process.env.SMTP_HOST === 'smtp.gmail.com' ||
    (process.env.SMTP_USER && process.env.SMTP_USER.endsWith('@gmail.com'));
  const port = Number(process.env.SMTP_PORT || 587);

  const transportOptions =
    isGmail && !process.env.SMTP_HOST
      ? {
          service: 'gmail',
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        }
      : {
          host: process.env.SMTP_HOST || 'smtp.gmail.com',
          port,
          secure: port === 465,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        };

  return nodemailer.createTransport(transportOptions);
};

export const notifyUserByEmail = async ({ recipientUsername, subject, text }) => {
  try {
    if (!isSignupEmailConfigured() || !recipientUsername) return;
    const recipient = await User.findOne({ username: recipientUsername }).select('email');
    if (!recipient?.email) return;

    const transporter = createTransporter();
    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"MarketPICT" <${process.env.SMTP_USER}>`,
      to: recipient.email,
      subject,
      text,
    });
  } catch (err) {
    logger.warn('email_notification_failed', {
      recipientUsername,
      subject,
      error: err.message,
    });
  }
};
