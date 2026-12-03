export function IdChip({ code, schemeName, kind }: { code: string; schemeName: string; kind: 'id' | 'book' }) {
  return (
    <div className="id-chip">
      <div className="id-chip__head">
        <div className="id-chip__seal" aria-hidden="true" />
        <div>
          <div className="id-chip__issuer">{kind === 'book' ? 'International ISBN Agency' : 'Synthetic ID authority'}</div>
          <div className="id-chip__kind">{schemeName}</div>
        </div>
      </div>

      <div className="id-chip__number">
        {code.split('').map((char, index) => (
          <span key={`${char}-${index}`} className={index === code.length - 1 ? 'id-chip__digit id-chip__digit--check' : 'id-chip__digit'}>
            {char}
          </span>
        ))}
      </div>

      <div className="id-chip__foot">
        <div>
          <div className="id-chip__micro">holder</div>
          <div className="id-chip__value">LAB PARTICIPANT</div>
        </div>
        <div>
          <div className="id-chip__micro">check digit</div>
          <div className="id-chip__value id-chip__value--accent">{code.slice(-1)}</div>
        </div>
      </div>
    </div>
  );
}
