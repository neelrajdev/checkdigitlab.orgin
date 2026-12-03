import type { Scheme } from '../schemes/types';
import { randomValidCode } from '../schemes/registry';
import { mulberry32 } from './rng';

/**
 * The specimen each scheme is measured on. Fixed codes are documented examples
 * from the scheme's own standard; the rest are generated from a fixed seed, so
 * every run — every reload, every machine — sweeps the same digits.
 */
const FIXED: Record<string, string> = {
  ean13: '4006381333931',
  upca: '036000291452',
  upce: '01234565',
  ean8: '96385074',
  itf14: '04006381333931',
  isbn13: '9780306406157',
  luhn: '4242424242424242',
  imei: '490154203237518',
  isbn10: '0306406152',
  isin: 'US0378331005',
};

export function specimenFor(scheme: Scheme): string {
  return FIXED[scheme.id] ?? randomValidCode(scheme, mulberry32(3));
}
