// Phone numbers are stored in international format (E.164), e.g. +2348031234567.
// The country's dialling code comes from the countries table; Nigeria has extra mobile rules.

export function normalizePhone(input: string, phoneCode = "+234"): string | null {
  const raw = input.replace(/[\s\-().]/g, "");
  if (!/^\+?\d+$/.test(raw)) return null;
  const code = phoneCode.replace("+", "");
  let national: string;
  if (raw.startsWith("+")) {
    if (!raw.startsWith(`+${code}`)) {
      // A number from another country: accept any valid international number.
      return /^\+[1-9]\d{7,14}$/.test(raw) ? raw : null;
    }
    national = raw.slice(code.length + 1);
  } else if (raw.startsWith(code) && raw.length > 10) {
    national = raw.slice(code.length);
  } else {
    national = raw;
  }
  national = national.replace(/^0/, "");
  if (code === "234") {
    if (!/^[789]\d{9}$/.test(national)) return null;
  } else if (!/^\d{6,12}$/.test(national)) {
    return null;
  }
  return `+${code}${national}`;
}

export function formatPhone(e164: string | null): string {
  if (!e164) return "";
  const m = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+234 ${m[1]} ${m[2]} ${m[3]}` : e164;
}
