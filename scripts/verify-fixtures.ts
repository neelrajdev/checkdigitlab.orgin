/**
 * Fixture check for every engine. Published example numbers from each scheme's
 * own standard, plus the blind spots each scheme is supposed to have. Run with
 * `npm run verify`; a non-zero exit means an engine changed behaviour.
 */
import { SCHEMES, normalise, schemeById } from '../src/schemes/registry';
import { upceToUpca } from '../src/schemes/extras';

interface Fixture {
  scheme: string;
  code: string;
  valid: boolean;
  note: string;
}

const FIXTURES: Fixture[] = [
  { scheme: 'ean13', code: '4006381333931', valid: true, note: 'GS1 example' },
  { scheme: 'ean13', code: '5901234123457', valid: true, note: 'GS1 example' },
  { scheme: 'ean13', code: '4006381333932', valid: false, note: 'one digit off' },
  { scheme: 'ean8', code: '96385074', valid: true, note: 'GS1 example' },
  { scheme: 'upca', code: '036000291452', valid: true, note: 'GS1 example' },
  { scheme: 'upca', code: '036000291453', valid: false, note: 'one digit off' },
  { scheme: 'upce', code: '01234565', valid: true, note: 'expands to 012345000065' },
  { scheme: 'upce', code: '01234566', valid: false, note: 'one digit off' },
  { scheme: 'itf14', code: '04006381333931', valid: true, note: 'GTIN-13 with a 0 indicator' },
  { scheme: 'itf14', code: '04006381333932', valid: false, note: 'one digit off' },
  { scheme: 'isbn13', code: '9780306406157', valid: true, note: 'ISO 2108 example' },
  { scheme: 'isbn10', code: '0306406152', valid: true, note: 'ISO 2108 example' },
  { scheme: 'isbn10', code: '080442957X', valid: true, note: 'check digit is X' },
  { scheme: 'isbn10', code: '0306406153', valid: false, note: 'one digit off' },
  { scheme: 'luhn', code: '4242424242424242', valid: true, note: 'test PAN' },
  { scheme: 'luhn', code: '4532015112830366', valid: true, note: 'known-good PAN' },
  { scheme: 'luhn', code: '4532015112830367', valid: false, note: 'known-bad PAN' },
  { scheme: 'imei', code: '490154203237518', valid: true, note: 'known-good IMEI' },
  { scheme: 'imei', code: '490154203237519', valid: false, note: 'one digit off' },
  { scheme: 'isin', code: 'US0378331005', valid: true, note: 'Apple ISIN' },
  { scheme: 'isin', code: 'GB0002634946', valid: true, note: 'UK gilt ISIN' },
  { scheme: 'isin', code: 'US0378331004', valid: false, note: 'one digit off' },
  { scheme: 'verhoeff', code: '2363', valid: true, note: 'Verhoeff (1969) example' },
  { scheme: 'verhoeff', code: '2364', valid: false, note: 'one digit off' },
  { scheme: 'damm', code: '5724', valid: true, note: 'Damm (2004) example: 572 with check digit 4' },
  { scheme: 'damm', code: '5725', valid: false, note: 'one digit off' },
];

let failures = 0;
let checks = 0;
const fail = (message: string) => {
  failures += 1;
  console.log(`  FAIL ${message}`);
};

console.log('fixtures');
for (const fixture of FIXTURES) {
  checks += 1;
  const scheme = schemeById(fixture.scheme);
  const code = normalise(fixture.code);
  const explanation = scheme.explain(code);
  const ok = explanation.valid === fixture.valid;
  console.log(
    `  ${ok ? 'ok  ' : 'FAIL'} ${fixture.scheme.padEnd(9)} ${code.padEnd(17)} ${fixture.valid ? 'valid  ' : 'invalid'} — ${fixture.note}`,
  );
  if (!ok) fail(`${fixture.scheme} ${code}: expected ${fixture.valid ? 'valid' : 'invalid'}, computed ${explanation.computed}`);
}

console.log('generation');
for (const scheme of SCHEMES) {
  checks += 1;
  const body = scheme.example.slice(0, -1);
  const check = scheme.compute(body);
  if (check.toUpperCase() !== scheme.example.slice(-1).toUpperCase()) {
    fail(`${scheme.id}: compute("${body}") gave ${check}, example says ${scheme.example.slice(-1)}`);
  } else {
    console.log(`  ok   ${scheme.id.padEnd(9)} body ${body} → ${check}`);
  }
}

console.log('blind spots (the arithmetic the schemes are famous for missing)');
const ean = '4006381333931';
const swapOfFive = (() => {
  for (let i = 0; i < ean.length - 1; i += 1) {
    const a = Number(ean[i]);
    const b = Number(ean[i + 1]);
    if (Math.abs(a - b) === 5) {
      return ean.slice(0, i) + ean[i + 1] + ean[i] + ean.slice(i + 2);
    }
  }
  return null;
})();

checks += 1;
if (!swapOfFive) {
  fail('fixture code has no neighbouring pair five apart to test with');
} else if (!schemeById('ean13').explain(swapOfFive).valid) {
  fail(`EAN-13 should miss ${swapOfFive}, but it was caught`);
} else {
  console.log(`  ok   ean13     misses the 5-apart swap ${swapOfFive}`);
}

// The same class of swap, applied to a valid Verhoeff and Damm number.
const pairBody = '1234567380';
for (const id of ['verhoeff', 'damm']) {
  checks += 1;
  const stateful = schemeById(id);
  const valid = `${pairBody}${stateful.compute(pairBody)}`;
  const swapped = swapAt(valid, 7);
  if (!stateful.explain(valid).valid) fail(`${id}: generated code ${valid} is not valid`);
  else if (stateful.explain(swapped).valid) fail(`${id} should catch the 5-apart swap ${swapped}`);
  else console.log(`  ok   ${id.padEnd(9)} catches the 5-apart swap in ${valid}`);
}

console.log('UPC-E expansion');
const expansions: [string, string][] = [
  ['01234565', '012345000065'],
  ['04252614', '042100005264'],
];
for (const [upce, upca] of expansions) {
  checks += 1;
  const got = upceToUpca(upce);
  if (got !== upca) fail(`UPC-E ${upce} expanded to ${got ?? 'null'}, expected ${upca}`);
  else console.log(`  ok   ${upce} → ${upca}`);
}

function swapAt(code: string, i: number): string {
  return code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2);
}

console.log(
  failures === 0
    ? `\n${checks} checks passed across ${SCHEMES.length} engines`
    : `\n${failures} of ${checks} checks failed across ${SCHEMES.length} engines`,
);
process.exitCode = failures === 0 ? 0 : 1;
