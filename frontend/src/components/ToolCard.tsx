import { Link } from 'react-router-dom';
import type { ToolWithOwner, Tool } from '../types';
import StarRating from './StarRating';

interface ToolCardProps {
  tool: ToolWithOwner | Tool;
  showOwner?: boolean;
  actions?: React.ReactNode;
}

function isWithOwner(tool: ToolWithOwner | Tool): tool is ToolWithOwner {
  return 'owner_name' in tool;
}

const conditionColors: Record<string, string> = {
  excellent: 'green',
  good: 'blue',
  fair: 'orange',
  poor: 'gray',
};

export default function ToolCard({ tool, showOwner = true, actions }: ToolCardProps) {
  return (
    <div className="tool-card card">
      <Link to={`/tools/${tool.id}`} className="tool-card-image">
        {tool.image_url ? (
          <img src={tool.image_url} alt={tool.name} loading="lazy" />
        ) : (
          <div className="tool-card-placeholder">🔧</div>
        )}
        {!tool.is_available && <div className="tool-unavailable">Currently borrowed</div>}
      </Link>

      <div className="tool-card-body">
        <Link to={`/tools/${tool.id}`} className="tool-card-title">
          {tool.name}
        </Link>

        <div className="tool-card-meta">
          <span className={`chip chip-${conditionColors[tool.condition]}`}>
            {tool.condition}
          </span>
          <span className="chip">{tool.category}</span>
          <span className="chip">{tool.neighborhood}</span>
        </div>

        {tool.deposit !== null && tool.deposit > 0 && (
          <div className="tool-deposit">Deposit: ${tool.deposit.toFixed(2)}</div>
        )}

        {showOwner && isWithOwner(tool) && (
          <div className="tool-owner">
            <Link to={`/profile/${tool.owner_id}`}>{tool.owner_name}</Link>
            <StarRating value={tool.owner_avg_rating} count={tool.owner_rating_count} size="sm" />
          </div>
        )}

        {actions && <div className="tool-card-actions">{actions}</div>}
      </div>
    </div>
  );
}
