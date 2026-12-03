export function DigitStrip({
  code,
  size = 'md',
  showIndex = false,
  missingCheck = false,
}: {
  code: string;
  size?: 'sm' | 'md' | 'lg';
  showIndex?: boolean;
  /** The last digit is not typed yet: reserve a slot for the computed one. */
  missingCheck?: boolean;
}) {
  if (!code) {
    return <div className="digits digits--empty">waiting for a number</div>;
  }

  return (
    <div className={`digits digits--${size}`}>
      <div className="digits__cells">
        {code.split('').map((char, index) => {
          const isCheck = !missingCheck && index === code.length - 1;
          return (
            <span className="digit-cell" key={`${char}-${index}`}>
              <span className={`digit ${isCheck ? 'digit--check' : ''}`}>{char}</span>
              {showIndex && <span className="digit-index">{index + 1}</span>}
            </span>
          );
        })}
        {missingCheck && (
          <span className="digit-cell">
            <span className="digit digit--missing">?</span>
            {showIndex && <span className="digit-index">{code.length + 1}</span>}
          </span>
        )}
      </div>
      <span className="digits__legend">
        <span className={`legend-dot ${missingCheck ? 'legend-dot--missing' : ''}`} />
        {missingCheck ? 'check digit to find' : 'check digit'}
      </span>
    </div>
  );
}
