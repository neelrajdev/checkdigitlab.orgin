export interface CardBrand {
  id: string;
  label: string;
  accent: string;
}

const BRANDS: { id: string; label: string; accent: string; test: RegExp }[] = [
  { id: 'visa', label: 'VISA', accent: '#8ab4ff', test: /^4/ },
  { id: 'mastercard', label: 'Mastercard', accent: '#ffb273', test: /^(5[1-5]|2(2[2-9]|[3-6][0-9]|7[01]|720))/ },
  { id: 'amex', label: 'Amex', accent: '#8ee6c8', test: /^3[47]/ },
  { id: 'discover', label: 'Discover', accent: '#ffd166', test: /^(6011|65|64[4-9])/ },
  { id: 'jcb', label: 'JCB', accent: '#ff9f9f', test: /^35/ },
  { id: 'unionpay', label: 'UnionPay', accent: '#c9a7ff', test: /^62/ },
  { id: 'diners', label: 'Diners', accent: '#a8d8ff', test: /^3(0[0-5]|[68])/ },
];

/** True when the prefix belongs to a real card network and the length could be a PAN. */
export function hasKnownIin(pan: string): boolean {
  return pan.length >= 15 && BRANDS.some((brand) => brand.test.test(pan));
}

export function detectBrand(pan: string): CardBrand {
  const found = BRANDS.find((b) => b.test.test(pan));
  return found ? { id: found.id, label: found.label, accent: found.accent } : { id: 'unknown', label: 'Unknown network', accent: '#9aa0aa' };
}

/** Length rules that go with the Luhn check for the main networks. */
export function brandLengthOk(pan: string, brandId: string): boolean {
  switch (brandId) {
    case 'amex':
      return pan.length === 15;
    case 'diners':
      return pan.length === 14;
    case 'visa':
    case 'mastercard':
    case 'discover':
    case 'jcb':
      return pan.length === 16 || pan.length === 19 || pan.length === 13;
    case 'unionpay':
      return pan.length >= 16 && pan.length <= 19;
    default:
      return true;
  }
}
