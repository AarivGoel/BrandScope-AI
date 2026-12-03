const crypto = require('crypto');

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 10;
const MAX_VERIFY_ATTEMPTS = 5;
const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

function generateOtp() {
  // Random 6-digit code, always zero-padded (e.g. "004821").
  const n = crypto.randomInt(0, 10 ** OTP_LENGTH);
  return String(n).padStart(OTP_LENGTH, '0');
}

function hashOtp(code) {
  return crypto.createHash('sha256').update(code).digest('hex');
}

/**
 * Sends the OTP email via Brevo's HTTPS API (not SMTP). Render's free tier blocks
 * outbound SMTP ports entirely, so a traditional mail library (e.g. nodemailer over
 * Gmail SMTP) can never connect from there — an HTTPS API call is unaffected by that
 * restriction, since it's just an ordinary web request like any other.
 */
async function sendOtpEmail(toEmail, code) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_USER;
  if (!apiKey || !senderEmail) {
    throw new Error('BREVO_API_KEY or EMAIL_USER is not set. Cannot send OTP emails.');
  }

  const res = await fetch(BREVO_SEND_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey
    },
    body: JSON.stringify({
      sender: { name: 'BrandScope AI', email: senderEmail },
      to: [{ email: toEmail }],
      subject: 'Your BrandScope AI login code',
      htmlContent: `<p>Your login code is <strong style="font-size:20px;letter-spacing:4px;">${code}</strong></p>
                    <p>It expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request this, you can ignore this email.</p>`
    })
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Brevo send failed (${res.status}): ${body.slice(0, 300)}`);
  }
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

  await sendOtpEmail(user.email, code);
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

module.exports = { createAndSendOtp, verifyOtp, generateOtp, hashOtp, sendOtpEmail };