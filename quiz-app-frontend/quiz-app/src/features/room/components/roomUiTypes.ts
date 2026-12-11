export type ResultRow = {
  userId: number;
  username: string;
  avatarUrl?: string | null;
  score: number;
  rank: number;
  accuracy: number | null;
};
