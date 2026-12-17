/**
 * Lightweight phone normalization to E.164 for duplicate detection and
 * WhatsApp click-to-chat links. Israeli local numbers (0XX…) are converted
 * using the agency's default country code. Not a full libphonenumber.
 */
export function normalizePhone(raw: string, defaultCountryCode = "972"): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let digits = trimmed.replace(/[^\d+]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  if (digits.startsWith("+")) {
    digits = `+${digits.slice(1).replace(/\D/g, "")}`;
  } else if (digits.startsWith("0")) {
    digits = `+${defaultCountryCode}${digits.slice(1)}`;
  } else if (digits.startsWith(defaultCountryCode) && digits.length > 9) {
    digits = `+${digits}`;
  } else {
    return null;
  }
  const len = digits.length - 1;
  return len >= 8 && len <= 15 ? digits : null;
}

/** wa.me link (digits only, no '+'), with an optional prefilled message. */
export function whatsappLink(e164: string, message?: string): string {
  const base = `https://wa.me/${e164.replace(/^\+/, "")}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
