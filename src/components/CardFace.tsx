import { detectBrand } from '../schemes/brands';

export function CardFace({
  pan,
  holder,
  expMonth,
  expYear,
  dimmed = false,
}: {
  pan: string;
  holder: string;
  expMonth: number;
  expYear: number;
  dimmed?: boolean;
}) {
  const brand = detectBrand(pan);
  const groups: string[] = [];
  for (let i = 0; i < pan.length; i += 4) groups.push(pan.slice(i, i + 4));

  return (
    <div
      className={`card-face ${dimmed ? 'card-face--dim' : ''}`}
      style={{ ['--brand-accent' as string]: brand.accent }}
    >
      <div className="card-face__sheen" />
      <div className="card-face__top">
        <div className="card-face__chip" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="card-face__brand">{brand.label}</div>
      </div>

      <div className="card-face__pan">
        {groups.map((group, gi) => (
          <span className="card-face__group" key={`${group}-${gi}`}>
            {group.split('').map((char, ci) => {
              const index = gi * 4 + ci;
              const isCheck = index === pan.length - 1;
              return (
                <span key={`${char}-${ci}`} className={isCheck ? 'card-face__digit card-face__digit--check' : 'card-face__digit'}>
                  {char}
                </span>
              );
            })}
          </span>
        ))}
      </div>

      <div className="card-face__foot">
        <div>
          <div className="card-face__micro">card holder</div>
          <div className="card-face__name">{holder}</div>
        </div>
        <div>
          <div className="card-face__micro">expires</div>
          <div className="card-face__name">
            {String(expMonth).padStart(2, '0')}/{String(expYear).slice(-2)}
          </div>
        </div>
      </div>

      <div className="card-face__watermark">DUMMY DATA</div>
    </div>
  );
}
