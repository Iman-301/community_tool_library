import db from './database';
import {
  User,
  PublicUser,
  Tool,
  ToolWithOwner,
  BorrowRequest,
  BorrowRequestDetailed,
  Rating,
  RatingWithRater,
  ToolCondition,
  RequestStatus,
} from '../types';

// ============ USER QUERIES ============

export const createUser = db.prepare<
  [string, string, string, string, string],
  User
>(`
  INSERT INTO users (email, password_hash, name, neighborhood, role)
  VALUES (?, ?, ?, ?, ?)
  RETURNING *
`);

export const findUserByEmail = db.prepare<[string], User>(`
  SELECT * FROM users WHERE email = ?
`);

export const findUserById = db.prepare<[number], User>(`
  SELECT * FROM users WHERE id = ?
`);

export const findPublicUserById = db.prepare<[number], PublicUser>(`
  SELECT id, email, name, neighborhood, role, is_suspended, avg_rating, rating_count, created_at
  FROM users WHERE id = ?
`);

export const listUsers = db.prepare<[], PublicUser>(`
  SELECT id, email, name, neighborhood, role, is_suspended, avg_rating, rating_count, created_at
  FROM users ORDER BY created_at DESC
`);

export const setUserSuspended = db.prepare<[number, number]>(`
  UPDATE users SET is_suspended = ? WHERE id = ?
`);

export const updateUserRating = db.prepare<[number]>(`
  UPDATE users
  SET avg_rating = (SELECT AVG(stars) FROM ratings WHERE ratee_id = users.id),
      rating_count = (SELECT COUNT(*) FROM ratings WHERE ratee_id = users.id)
  WHERE id = ?
`);

// ============ TOOL QUERIES ============

export const createTool = db.prepare<
  [number, string, string | null, string, ToolCondition, string, number | null, string | null],
  Tool
>(`
  INSERT INTO tools (owner_id, name, description, category, condition, neighborhood, deposit, image_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  RETURNING *
`);

export const findToolById = db.prepare<[number], ToolWithOwner>(`
  SELECT t.*, u.name as owner_name, u.avg_rating as owner_avg_rating, u.rating_count as owner_rating_count
  FROM tools t
  JOIN users u ON t.owner_id = u.id
  WHERE t.id = ?
`);

export const findToolsByOwner = db.prepare<[number], Tool>(`
  SELECT * FROM tools WHERE owner_id = ? ORDER BY created_at DESC
`);

export const updateTool = db.prepare<
  [string, string | null, string, ToolCondition, string, number | null, string | null, number, number],
  Tool
>(`
  UPDATE tools
  SET name = ?, description = ?, category = ?, condition = ?, neighborhood = ?, deposit = ?, image_url = ?, is_available = ?, updated_at = datetime('now')
  WHERE id = ?
  RETURNING *
`);

export const deleteTool = db.prepare<[number]>(`
  DELETE FROM tools WHERE id = ?
`);

export const setToolAvailability = db.prepare<[number, number]>(`
  UPDATE tools SET is_available = ?, updated_at = datetime('now') WHERE id = ?
`);

export const getDistinctCategories = db.prepare<[], { category: string }>(`
  SELECT DISTINCT category FROM tools ORDER BY category
`);

export const getDistinctNeighborhoods = db.prepare<[], { neighborhood: string }>(`
  SELECT DISTINCT neighborhood FROM tools ORDER BY neighborhood
`);

// Dynamic search query built at runtime
export function searchTools(params: {
  q?: string;
  category?: string;
  neighborhood?: string;
  condition?: string;
  availableOnly?: boolean;
  excludeOwnerId?: number;
  limit?: number;
  offset?: number;
}): { tools: ToolWithOwner[]; total: number } {
  let where = `WHERE u.is_suspended = 0`;
  const args: (string | number)[] = [];

  if (params.q) {
    where += ` AND (t.name LIKE ? OR t.description LIKE ?)`;
    const like = `%${params.q}%`;
    args.push(like, like);
  }
  if (params.category) {
    where += ` AND t.category = ?`;
    args.push(params.category);
  }
  if (params.neighborhood) {
    where += ` AND t.neighborhood = ?`;
    args.push(params.neighborhood);
  }
  if (params.condition) {
    where += ` AND t.condition = ?`;
    args.push(params.condition);
  }
  if (params.availableOnly) {
    where += ` AND t.is_available = 1`;
  }
  if (params.excludeOwnerId !== undefined) {
    where += ` AND t.owner_id != ?`;
    args.push(params.excludeOwnerId);
  }

  const from = `FROM tools t JOIN users u ON t.owner_id = u.id ${where}`;

  const countRow = db.prepare(`SELECT COUNT(*) as total ${from}`).get(...args) as { total: number };

  const limit = params.limit ?? 12;
  const offset = params.offset ?? 0;
  const dataSql = `
    SELECT t.*, u.name as owner_name, u.avg_rating as owner_avg_rating, u.rating_count as owner_rating_count
    ${from}
    ORDER BY t.created_at DESC
    LIMIT ? OFFSET ?
  `;

  const tools = db.prepare(dataSql).all(...args, limit, offset) as ToolWithOwner[];

  return { tools, total: countRow.total };
}

// ============ BORROW REQUEST QUERIES ============

export const createBorrowRequest = db.prepare<
  [number, number, number, string, string, string | null],
  BorrowRequest
>(`
  INSERT INTO borrow_requests (tool_id, borrower_id, owner_id, start_date, end_date, message)
  VALUES (?, ?, ?, ?, ?, ?)
  RETURNING *
`);

export const findBorrowRequestById = db.prepare<[number], BorrowRequest>(`
  SELECT * FROM borrow_requests WHERE id = ?
`);

const DETAILED_REQUEST_SELECT = `
  SELECT
    br.*,
    t.name as tool_name,
    t.image_url as tool_image_url,
    b.name as borrower_name,
    b.avg_rating as borrower_avg_rating,
    b.rating_count as borrower_rating_count,
    o.name as owner_name,
    o.avg_rating as owner_avg_rating,
    o.rating_count as owner_rating_count,
    CASE WHEN br.status = 'approved' AND date(br.end_date) < date('now') THEN 1 ELSE 0 END as is_overdue,
    CASE WHEN EXISTS(SELECT 1 FROM ratings r WHERE r.request_id = br.id AND r.rater_id = br.borrower_id) THEN 1 ELSE 0 END as borrower_rated,
    CASE WHEN EXISTS(SELECT 1 FROM ratings r WHERE r.request_id = br.id AND r.rater_id = br.owner_id) THEN 1 ELSE 0 END as owner_rated
  FROM borrow_requests br
  JOIN tools t ON br.tool_id = t.id
  JOIN users b ON br.borrower_id = b.id
  JOIN users o ON br.owner_id = o.id
`;

export const findDetailedRequestById = db.prepare<[number], BorrowRequestDetailed>(`
  ${DETAILED_REQUEST_SELECT}
  WHERE br.id = ?
`);

export const findRequestsByBorrower = db.prepare<[number], BorrowRequestDetailed>(`
  ${DETAILED_REQUEST_SELECT}
  WHERE br.borrower_id = ?
  ORDER BY br.created_at DESC
`);

export const findRequestsByOwner = db.prepare<[number], BorrowRequestDetailed>(`
  ${DETAILED_REQUEST_SELECT}
  WHERE br.owner_id = ?
  ORDER BY br.created_at DESC
`);

export const findOverdueRequests = db.prepare<[], BorrowRequestDetailed>(`
  ${DETAILED_REQUEST_SELECT}
  WHERE br.status = 'approved' AND date(br.end_date) < date('now')
  ORDER BY br.end_date ASC
`);

export const updateRequestStatus = db.prepare<[RequestStatus, number]>(`
  UPDATE borrow_requests SET status = ?, updated_at = datetime('now') WHERE id = ?
`);

export const markRequestReturned = db.prepare<[number]>(`
  UPDATE borrow_requests
  SET status = 'returned', returned_at = datetime('now'), updated_at = datetime('now')
  WHERE id = ?
`);

export const findOverlappingApprovedRequest = db.prepare<
  [number, string, string],
  BorrowRequest
>(`
  SELECT * FROM borrow_requests
  WHERE tool_id = ?
    AND status = 'approved'
    AND NOT (date(end_date) < date(?) OR date(start_date) > date(?))
  LIMIT 1
`);

// ============ RATING QUERIES ============

export const createRating = db.prepare<
  [number, number, number, number, string | null],
  Rating
>(`
  INSERT INTO ratings (request_id, rater_id, ratee_id, stars, comment)
  VALUES (?, ?, ?, ?, ?)
  RETURNING *
`);

export const findRatingByRequestAndRater = db.prepare<[number, number], Rating>(`
  SELECT * FROM ratings WHERE request_id = ? AND rater_id = ?
`);

export const findRatingsForUser = db.prepare<[number], RatingWithRater>(`
  SELECT r.*, u.name as rater_name
  FROM ratings r
  JOIN users u ON r.rater_id = u.id
  WHERE r.ratee_id = ?
  ORDER BY r.created_at DESC
`);

// ============ TRANSACTIONS ============

export const approveRequestTx = db.transaction((requestId: number, toolId: number) => {
  updateRequestStatus.run('approved', requestId);
  setToolAvailability.run(0, toolId);
});

export const returnRequestTx = db.transaction((requestId: number, toolId: number) => {
  markRequestReturned.run(requestId);
  setToolAvailability.run(1, toolId);
});

export const createRatingTx = db.transaction(
  (requestId: number, raterId: number, rateeId: number, stars: number, comment: string | null) => {
    const rating = createRating.get(requestId, raterId, rateeId, stars, comment);
    updateUserRating.run(rateeId);
    return rating;
  }
);
