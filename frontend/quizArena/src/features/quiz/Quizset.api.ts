// ============================================
// QUIZ SET API SLICE
// ============================================
import api from '../../services/http';
import type {
  QuizSetDto,
  QuizSetDetailDto,
  CreateQuizSetDto,
  UpdateQuizSetDto,
  QuestionDto,
} from '../quiz/Quizset.types';

/**
 * API client cho tất cả các thao tác liên quan đến Quiz Sets
 * Sử dụng axios wrapper từ services/http
 */
export const quizSetApi = {
  /**
   * Lấy danh sách các Quiz Set công khai (public)
   * Endpoint: GET /api/QuizSets/public
   * Không cần authentication
   */
  getPublicQuizSets: async (): Promise<QuizSetDto[]> => {
    const response = await api.get<QuizSetDto[]>('/api/QuizSets/public');
    return response.data;
  },

  /**
   * Lấy danh sách Quiz Set của user hiện tại
   * Endpoint: GET /api/QuizSets/my
   * Yêu cầu: User đã login (có token)
   */
  getMyQuizSets: async (): Promise<QuizSetDto[]> => {
    const response = await api.get<QuizSetDto[]>('/api/QuizSets/my');
    return response.data;
  },

  /**
   * Lấy chi tiết một Quiz Set (bao gồm danh sách câu hỏi)
   * Endpoint: GET /api/QuizSets/{id}
   * @param id - ID của quiz set cần lấy
   */
  getQuizSetDetail: async (id: number): Promise<QuizSetDetailDto> => {
    const response = await api.get<QuizSetDetailDto>(`/api/QuizSets/${id}`);
    return response.data;
  },

  /**
   * Tạo mới một Quiz Set
   * Endpoint: POST /api/QuizSets
   * @param dto - Dữ liệu để tạo quiz set mới
   */
  createQuizSet: async (dto: CreateQuizSetDto): Promise<QuizSetDto> => {
    const response = await api.post<QuizSetDto>('/api/QuizSets', dto);
    return response.data;
  },

  /**
   * Cập nhật thông tin Quiz Set
   * Endpoint: PATCH /api/QuizSets/{id}
   * @param id - ID của quiz set cần update
   * @param dto - Dữ liệu cần cập nhật (partial)
   */
  updateQuizSet: async (
    id: number,
    dto: UpdateQuizSetDto
  ): Promise<QuizSetDto> => {
    const response = await api.patch<QuizSetDto>(`/api/QuizSets/${id}`, dto);
    return response.data;
  },

  /**
   * Xóa một Quiz Set
   * Endpoint: DELETE /api/QuizSets/{id}
   * @param id - ID của quiz set cần xóa
   * Lưu ý: Chỉ owner mới có quyền xóa
   */
  deleteQuizSet: async (id: number): Promise<void> => {
    await api.delete(`/api/QuizSets/${id}`);
  },

  /**
   * Thêm câu hỏi mới vào Quiz Set
   * Endpoint: POST /api/QuizSets/{id}/questions
   * @param quizSetId - ID của quiz set cần thêm câu hỏi
   * @param questionDto - Dữ liệu câu hỏi mới
   */
 addQuestionToQuizSet: async (
  quizSetId: number,
  questionDto: QuestionDto
): Promise<QuestionDto> => {
  try {
    const response = await api.post<QuestionDto>(
      `/api/QuizSets/${quizSetId}/questions`,
      questionDto
    );
    return response.data;
  } catch (err: any) {
    console.error('=== LỖI API 400 CHI TIẾT ===');
    console.error('Status:', err.response?.status);
    console.error('Full error response:', err.response?.data);           // ← quan trọng nhất
    if (err.response?.data?.errors) {
      console.error('Validation errors:', err.response.data.errors);     // field nào fail
    }
    if (err.response?.data?.title) {
      console.error('Title:', err.response.data.title);
    }
    throw err;
  }
},
};

