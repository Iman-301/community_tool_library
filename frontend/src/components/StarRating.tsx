interface StarRatingProps {
  value: number | null;
  count?: number;
  size?: 'sm' | 'md' | 'lg';
}

export default function StarRating({ value, count, size = 'md' }: StarRatingProps) {
  if (value === null || value === undefined) {
    return <span className={`star-rating star-rating-${size} muted`}>No ratings yet</span>;
  }

  const rounded = Math.round(value * 10) / 10;
  const fullStars = Math.floor(value);
  const hasHalf = value - fullStars >= 0.5;

  return (
    <span className={`star-rating star-rating-${size}`}>
      <span className="stars" aria-label={`${rounded} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((i) => {
          let char = '☆';
          if (i <= fullStars) char = '★';
          else if (i === fullStars + 1 && hasHalf) char = '★';
          return (
            <span key={i} className={i <= fullStars || (i === fullStars + 1 && hasHalf) ? 'filled' : ''}>
              {char}
            </span>
          );
        })}
      </span>
      <span className="rating-value">{rounded}</span>
      {count !== undefined && <span className="rating-count">({count})</span>}
    </span>
  );
}

interface StarInputProps {
  value: number;
  onChange: (value: number) => void;
}

export function StarInput({ value, onChange }: StarInputProps) {
  return (
    <div className="star-input" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          className={`star-btn ${i <= value ? 'filled' : ''}`}
          onClick={() => onChange(i)}
          aria-label={`${i} stars`}
          aria-pressed={i === value}
        >
          {i <= value ? '★' : '☆'}
        </button>
      ))}
    </div>
  );
}
