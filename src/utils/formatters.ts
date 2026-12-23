const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Formats YYYY-MM-DD to Indian clinical format DD MMM YYYY (e.g. 23 Dec 2026) */
export function formatDate(isoDate: string | undefined | null): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2].padStart(2, '0');
  const month = MONTHS[monthIdx];
  if (!month) return isoDate;
  return `${day} ${month} ${year}`;
}

/** Formats YYYY-MM-DD to short DD MMM (e.g. 22 Dec) */
export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2].padStart(2, '0');
  const month = MONTHS[monthIdx];
  return month ? `${day} ${month}` : isoDate;
}

/** Formats a Date object as DD MMM YYYY, hh:mm AM/PM */
export function formatTimestampNow(): string {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = MONTHS[now.getMonth()];
  const year = now.getFullYear();
  let hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hourStr = String(hours).padStart(2, '0');
  return `${day} ${month} ${year}, ${hourStr}:${minutes} ${ampm}`;
}

/** Returns today's date as YYYY-MM-DD */
export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Validates SwasthyaLink Patient ID format (e.g. SL-IN-48219) */
export function isValidPatientId(id: string): boolean {
  return /^SL-IN-\d{5}$/i.test(id.trim());
}

/** Validates email format */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Formats phone check (accepts Indian/international phone with at least 10 digits) */
export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

/** Generates a random SwasthyaLink ID */
export function generatePatientId(existingIds: string[]): string {
  let candidate = '';
  do {
    const num = Math.floor(10000 + Math.random() * 89999);
    candidate = `SL-IN-${num}`;
  } while (existingIds.includes(candidate));
  return candidate;
}

/** Generates a simple unique ID */
export function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Capitalises category label */
export function formatTreatmentCategory(cat: string): string {
  return cat.charAt(0).toUpperCase() + cat.slice(1);
}
