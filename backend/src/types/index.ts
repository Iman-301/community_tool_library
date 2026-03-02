export type UserRole = 'user' | 'admin';

export interface User {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  neighborhood: string;
  role: UserRole;
  is_suspended: 0 | 1;
  avg_rating: number | null;
  rating_count: number;
  created_at: string;
}

export type PublicUser = Omit<User, 'password_hash'>;

export type ToolCondition = 'excellent' | 'good' | 'fair' | 'poor';

export interface Tool {
  id: number;
  owner_id: number;
  name: string;
  description: string | null;
  category: string;
  condition: ToolCondition;
  neighborhood: string;
  deposit: number | null;
  image_url: string | null;
  is_available: 0 | 1;
  created_at: string;
  updated_at: string;
}

export interface ToolWithOwner extends Tool {
  owner_name: string;
  owner_avg_rating: number | null;
  owner_rating_count: number;
}

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'returned' | 'cancelled';

export interface BorrowRequest {
  id: number;
  tool_id: number;
  borrower_id: number;
  owner_id: number;
  start_date: string;
  end_date: string;
  status: RequestStatus;
  message: string | null;
  created_at: string;
  updated_at: string;
  returned_at: string | null;
}

export interface BorrowRequestDetailed extends BorrowRequest {
  tool_name: string;
  tool_image_url: string | null;
  borrower_name: string;
  borrower_avg_rating: number | null;
  borrower_rating_count: number;
  owner_name: string;
  owner_avg_rating: number | null;
  owner_rating_count: number;
  is_overdue: 0 | 1;
  borrower_rated: 0 | 1;
  owner_rated: 0 | 1;
}

export interface Rating {
  id: number;
  request_id: number;
  rater_id: number;
  ratee_id: number;
  stars: number;
  comment: string | null;
  created_at: string;
}

export interface RatingWithRater extends Rating {
  rater_name: string;
}

export interface JwtPayload {
  userId: number;
  email: string;
  role: UserRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}
