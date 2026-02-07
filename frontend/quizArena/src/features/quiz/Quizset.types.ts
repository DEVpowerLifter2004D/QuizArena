// ============================================
// QUIZ SET TYPES
// ============================================

/**
 * DTO cơ bản của một Quiz Set (bộ câu hỏi)
 * Dùng cho danh sách public hoặc my quiz sets
 */
export interface QuizSetDto {
  id: number;
  title: string;
  description?: string;
  creatorId: number;
  creatorUsername?: string; // Tên người tạo (nếu backend trả về)
  isPublic: boolean;
  categoryId?: number;
  categoryName?: string;
  tags?: string[];
  questionCount: number;
  createdAt: string;
  updatedAt?: string;
}

/**
 * Chi tiết đầy đủ của Quiz Set, bao gồm danh sách câu hỏi
 * Dùng khi xem chi tiết hoặc edit một bộ quiz
 */
export interface QuizSetDetailDto extends QuizSetDto {
  questions: QuestionDto[];
}

/**
 * DTO để tạo mới một Quiz Set
 */
export interface CreateQuizSetDto {
  title: string;
  description?: string;
  isPublic: boolean;
  categoryId?: number;
  tags?: string[];
}

/**
 * DTO để cập nhật Quiz Set (tất cả field đều optional trừ những field bắt buộc)
 */
export interface UpdateQuizSetDto {
  title?: string;
  description?: string;
  isPublic?: boolean;
  categoryId?: number;
  tags?: string[];
}

/**
 * DTO của một câu hỏi trong Quiz Set
 */
// ============================================
// QUESTION DTO - KHỚP 100% VỚI BACKEND
// ============================================
// features/quiz/Quizset.types.ts
export interface QuestionDto {
  id?: number;
  categoryId: number;
  userId?: number;
  questionText: string;      // ← Backend dùng questionText, không phải content
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string;     // "A", "B", "C", "D"
  difficulty: number;        // 1-3
  quizSetId?: number;
}
/**
 * Response khi thêm câu hỏi vào Quiz Set
 */
export interface AddQuestionResponse {
  question: QuestionDto;
  quizSet?: QuizSetDto; // Có thể trả về quiz set đã update
}