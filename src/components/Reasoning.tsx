import type { Explanation, Scheme } from '../schemes/types';

export function Reasoning({ explanation, scheme }: { explanation: Explanation; scheme: Scheme }) {
  const arithmetic = explanation.arithmetic;

  return (
    <div className="reasoning">
      {arithmetic.kind === 'weighted' ? (
        <div className="calc-wrap">
          <table className="calc">
            <thead>
              <tr>
                <th>#</th>
                <th>digit</th>
                <th>weight</th>
                <th>value</th>
              </tr>
            </thead>
            <tbody>
              {arithmetic.rows.map((row) => (
                <tr key={row.position}>
                  <td className="calc__index">{row.position}</td>
                  <td className="calc__digit">{row.digit}</td>
                  <td className="calc__weight">×{row.weight}</td>
                  <td className="calc__value">{row.product}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="calc-wrap">
          <table className="calc">
            <thead>
              <tr>
                <th>#</th>
                <th>digit</th>
                <th>state</th>
                <th>becomes</th>
              </tr>
            </thead>
            <tbody>
              {arithmetic.rows.map((row) => (
                <tr key={`${row.position}-${row.to}`}>
                  <td className="calc__index">{row.position}</td>
                  <td className="calc__digit">{row.digit}</td>
                  <td className="calc__weight">{row.from}</td>
                  <td className="calc__value">{row.to}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="proof">
        {arithmetic.kind === 'weighted' ? (
          <>
            <div className="proof__row">
              <span>sum of weighted digits</span>
              <span className="proof__value">{arithmetic.sum}</span>
            </div>
            <div className="proof__row">
              <span>+ check digit as given</span>
              <span className="proof__value">{explanation.given}</span>
            </div>
            <div className="proof__row proof__row--strong">
              <span>total</span>
              <span className="proof__value">{arithmetic.total}</span>
            </div>
            <div className={`proof__verdict ${explanation.valid ? 'is-ok' : 'is-bad'}`}>
              {arithmetic.total} mod {arithmetic.modulus} ={' '}
              {((arithmetic.total % arithmetic.modulus) + arithmetic.modulus) % arithmetic.modulus}
              <span>{explanation.valid ? 'passes' : 'fails'}</span>
            </div>
          </>
        ) : (
          <>
            <div className="proof__row">
              <span>state after the data digits</span>
              <span className="proof__value">{arithmetic.finalState}</span>
            </div>
            <div className="proof__row">
              <span>check digit must return it to 0</span>
              <span className="proof__value">{explanation.computed}</span>
            </div>
            <div className={`proof__verdict ${explanation.valid ? 'is-ok' : 'is-bad'}`}>
              appended {explanation.given} → state 0
              <span>{explanation.valid ? 'passes' : 'fails'}</span>
            </div>
          </>
        )}
      </div>

      <p className="reasoning__formula">
        <span className="eyebrow">rule</span>
        <span>
          <strong>{scheme.family}</strong> — {explanation.formula}
        </span>
      </p>
    </div>
  );
}
