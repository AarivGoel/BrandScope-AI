const crypto = require('crypto');
const nodemailer = require('nodemailer');

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 10;
const MAX_VERIFY_ATTEMPTS = 5;

let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_APP_PASSWORD;
  if (!user || !pass) {
    throw new Error('EMAIL_USER or EMAIL_APP_PASSWORD is not set. Cannot send OTP emails.');
  }
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass }
  });
  return transporter;
}

function generateOtp() {
  // Random 6-digit code, always zero-padded (e.g. "004821").
  const n = crypto.randomInt(0, 10 ** OTP_LENGTH);
  return String(n).padStart(OTP_LENGTH, '0');
}

function hashOtp(code) {
  return crypto.createHash('sha256').update(code).digest('hex');
}

/**
 * Generates an OTP, saves its hash + expiry + a fresh attempt counter onto the user
 * document, and emails the plain code to the user. Throws if email sending fails,
 * so the caller can tell the client login could not proceed.
 */
async function createAndSendOtp(user) {
  const code = generateOtp();
  user.otpCode = hashOtp(code);
  user.otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  user.otpAttempts = 0;
  await user.save();

  const mailer = getTransporter();
  await mailer.sendMail({
    from: `"BrandScope AI" <${process.env.EMAIL_USER}>`,
    to: user.email,
    subject: 'Your BrandScope AI login code',
    text: `Your login code is ${code}. It expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request this, you can ignore this email.`,
    html: `<p>Your login code is <strong style="font-size:20px;letter-spacing:4px;">${code}</strong></p>
           <p>It expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request this, you can ignore this email.</p>`
  });
}

/**
 * Verifies a submitted code against the stored hash, enforcing expiry and a
 * limited number of attempts (to stop guessing the 6-digit code). On success,
 * clears the OTP fields so the code cannot be reused.
 */
async function verifyOtp(user, submittedCode) {
  if (!user.otpCode || !user.otpExpiresAt) {
    return { ok: false, reason: 'No pending login code. Please log in again.' };
  }
  if (Date.now() > new Date(user.otpExpiresAt).getTime()) {
    user.otpCode = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();
    return { ok: false, reason: 'Code expired. Please log in again.' };
  }
  if ((user.otpAttempts || 0) >= MAX_VERIFY_ATTEMPTS) {
    user.otpCode = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();
    return { ok: false, reason: 'Too many incorrect attempts. Please log in again.' };
  }

  const submitted = String(submittedCode || '').trim();
  const matches = submitted.length === OTP_LENGTH && hashOtp(submitted) === user.otpCode;

  if (!matches) {
    user.otpAttempts = (user.otpAttempts || 0) + 1;
    await user.save();
    return { ok: false, reason: 'Incorrect code.' };
  }

  user.otpCode = undefined;
  user.otpExpiresAt = undefined;
  user.otpAttempts = 0;
  await user.save();
  return { ok: true };
}

module.exports = { createAndSendOtp, verifyOtp };