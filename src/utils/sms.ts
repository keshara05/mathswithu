/**
 * Normalize phone numbers for Sri Lankan Mobitel/Dialog/etc. SIM SMS links.
 * Accepts inputs like "071 234 5678", "0712345678", "712345678", "+94712345678".
 */
export function normalizePhoneForSms(raw: string, defaultCountryCode = '+94'): string {
  const cleaned = raw.replace(/[^\d+]/g, '');
  if (!cleaned) return '';

  if (cleaned.startsWith('+')) {
    return cleaned;
  }

  if (cleaned.startsWith('00')) {
    return `+${cleaned.slice(2)}`;
  }

  const codeDigits = defaultCountryCode.replace(/[^\d]/g, '');

  // Already starts with country code (e.g., 94712345678)
  if (codeDigits && cleaned.startsWith(codeDigits) && cleaned.length >= codeDigits.length + 9) {
    return `+${cleaned}`;
  }

  // Local Sri Lankan mobile format starting with 0 (e.g., 0712345678)
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return `${defaultCountryCode}${cleaned.slice(1)}`;
  }

  // Missing leading zero (e.g., 712345678)
  if (cleaned.length === 9 && cleaned.startsWith('7')) {
    return `${defaultCountryCode}${cleaned}`;
  }

  return cleaned;
}

export function formatPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith('94')) {
    return `0${digits.slice(2, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return raw;
}

export function isValidMobile(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

export function detectCarrierHint(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  let local = digits;
  if (digits.startsWith('94') && digits.length === 11) {
    local = `0${digits.slice(2)}`;
  }
  if (!local.startsWith('07') || local.length < 3) return null;
  const prefix = local.slice(0, 3);
  if (prefix === '070' || prefix === '071') return 'Mobitel';
  if (prefix === '074' || prefix === '076' || prefix === '077') return 'Dialog';
  if (prefix === '075') return 'Airtel';
  if (prefix === '072' || prefix === '078') return 'Hutch';
  return null;
}

export function buildSmsUri(phone: string, body: string, defaultCountryCode = '+94'): string {
  const normalized = normalizePhoneForSms(phone, defaultCountryCode);
  const encodedBody = encodeURIComponent(body);
  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const separator = isIOS ? '&' : '?';
  return `sms:${normalized}${separator}body=${encodedBody}`;
}

export function openNativeSms(phone: string, body: string, defaultCountryCode = '+94'): void {
  const uri = buildSmsUri(phone, body, defaultCountryCode);
  const anchor = document.createElement('a');
  anchor.href = uri;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Build a direct WhatsApp chat URL (wa.me) with pre-filled message.
 */
export function buildWhatsAppUrl(phone: string, body: string, defaultCountryCode = '+94'): string {
  const normalized = normalizePhoneForSms(phone, defaultCountryCode).replace(/\D/g, '');
  const encodedBody = encodeURIComponent(body);
  return `https://wa.me/${normalized}?text=${encodedBody}`;
}

export function renderTemplate(
  template: string,
  variables: Record<string, string | number | undefined>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const val = variables[key];
    return val !== undefined && val !== null ? String(val) : '';
  });
}

/**
 * Estimates SMS segments so teacher can keep messages within 1 SMS credit on Mobitel packages.
 */
export function countSmsSegments(text: string): { chars: number; segments: number; limit: number } {
  const hasUnicode = /[^\u0000-\u007F]/.test(text);
  const chars = text.length;
  const singleLimit = hasUnicode ? 70 : 160;
  const multiLimit = hasUnicode ? 67 : 153;
  if (chars <= singleLimit) {
    return { chars, segments: chars === 0 ? 0 : 1, limit: singleLimit };
  }
  return { chars, segments: Math.ceil(chars / multiLimit), limit: multiLimit };
}
