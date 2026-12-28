export interface ValidationResult {
  valid: boolean;
  error?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;
const USERNAME_RE = /^[a-zA-Z0-9._]{3,30}$/;
const OTP_RE = /^[0-9]{6}$/;

export function validateEmail(email: string): ValidationResult {
  const v = email.trim();
  if (!v) return { valid: false, error: 'Email address is required.' };
  if (!EMAIL_RE.test(v)) return { valid: false, error: 'Enter a valid email address.' };
  return { valid: true };
}

export function validatePhone(phone: string): ValidationResult {
  const digits = phone.replace(/[\s()-]/g, '');
  if (!digits) return { valid: false, error: 'Phone number is required.' };
  if (!PHONE_RE.test(digits)) return { valid: false, error: 'Enter a valid 7–15 digit phone number.' };
  return { valid: true };
}

export function validateUsername(username: string): ValidationResult {
  const v = username.trim();
  if (!v) return { valid: false, error: 'Username is required.' };
  if (!USERNAME_RE.test(v)) {
    return { valid: false, error: 'Username must be 3–30 characters (letters, numbers, . or _).' };
  }
  return { valid: true };
}

export function validateIdentifier(identifier: string): ValidationResult {
  const v = identifier.trim();
  if (!v) return { valid: false, error: 'Enter your username, email, or mobile number.' };
  if (v.length < 3) return { valid: false, error: 'Identifier must be at least 3 characters.' };
  return { valid: true };
}

export function validatePassword(password: string, minLength = 6): ValidationResult {
  if (!password) return { valid: false, error: 'Password is required.' };
  if (password.length < minLength) {
    return { valid: false, error: `Password must be at least ${minLength} characters.` };
  }
  return { valid: true };
}

export function validateOtp(code: string): ValidationResult {
  const v = code.trim();
  if (!OTP_RE.test(v)) return { valid: false, error: 'Enter a valid 6-digit OTP code.' };
  return { valid: true };
}

export function validateProfileUpdate(input: {
  displayName?: string;
  username?: string;
  email?: string;
  phone?: string;
}): ValidationResult {
  if (input.displayName !== undefined && !input.displayName.trim()) {
    return { valid: false, error: 'Display name cannot be empty.' };
  }
  if (input.username !== undefined) {
    const u = validateUsername(input.username);
    if (!u.valid) return u;
  }
  if (input.email !== undefined && input.email.trim()) {
    const e = validateEmail(input.email);
    if (!e.valid) return e;
  }
  if (input.phone !== undefined && input.phone.trim()) {
    const p = validatePhone(input.phone);
    if (!p.valid) return p;
  }
  return { valid: true };
}

export function validatePostPayload(input: {
  type: 'post' | 'short' | 'story' | 'vision' | 'ghost_note' | 'verified_voice';
  caption?: string;
  mediaIds?: string[];
}): ValidationResult {
  const hasCaption = !!input.caption?.trim();
  const hasMedia = (input.mediaIds?.length ?? 0) > 0;
  if (!hasCaption && !hasMedia) {
    return { valid: false, error: 'Add a caption or attach media before publishing.' };
  }
  if (input.caption && input.caption.length > 2200) {
    return { valid: false, error: 'Caption cannot exceed 2200 characters.' };
  }
  return { valid: true };
}

export function validateComment(text: string): ValidationResult {
  const v = text.trim();
  if (!v) return { valid: false, error: 'Comment cannot be empty.' };
  if (v.length > 1000) return { valid: false, error: 'Comment cannot exceed 1000 characters.' };
  return { valid: true };
}

export function validatePaymentOrder(input: {
  amount: number;
  productinfo: string;
  email?: string;
  phone?: string;
}): ValidationResult {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { valid: false, error: 'Payment amount must be greater than zero.' };
  }
  if (!input.productinfo.trim()) {
    return { valid: false, error: 'Order description is required.' };
  }
  if (input.email) {
    const e = validateEmail(input.email);
    if (!e.valid) return e;
  }
  if (input.phone) {
    const p = validatePhone(input.phone);
    if (!p.valid) return p;
  }
  return { valid: true };
}
