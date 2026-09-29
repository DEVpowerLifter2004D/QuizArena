import axiosClient from './axiosClient';

export interface CategoryDto {
  id: number;
  name: string;
  description?: string | null;
  iconUrl?: string | null;
  isActive?: boolean;
}

export interface QuestionOptionDto {
  id?: number;
  questionId?: number;
  key: string;
  text: string;
  imageUrl?: string | null;
  isCorrect: boolean;
  displayOrder: number;
}

export interface QuestionDto {
  id?: number;
  categoryId?: number | null;
  userId?: number;
  creatorId?: number;
  quizSetId?: number | null;
  questionText: string;
  imageUrl?: string | null;
  explanationText?: string | null;
  difficulty: number;
  questionType?: 'MultipleChoice' | 'TrueFalse' | 'MultipleCorrect' | string;
  isApproved?: boolean;
  createdAt?: string;
  options?: QuestionOptionDto[];

  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctAnswer?: string;
}

export interface QuizSetDto {
  id: number;
  creatorId?: number;
  creatorUsername?: string;
  creator?: {
    id?: number;
    username?: string;
  };
  title: string;
  description?: string | null;
  categoryId?: number | null;
  categoryName?: string | null;
  category?: CategoryDto | null;
  isPublic: boolean;
  isAIGenerated?: boolean;
  difficultyLabel?: string | null;
  totalQuestions?: number;
  questionCount?: number;
  createdAt?: string;
}

export interface QuizSetDetailDto extends QuizSetDto {
  questions: QuestionDto[];
}

export interface CreateQuizSetDto {
  title: string;
  description?: string | null;
  categoryId?: number | null;
  isPublic: boolean;
  isAIGenerated?: boolean;
}

export interface UpdateQuizSetDto {
  title?: string;
  description?: string | null;
  categoryId?: number | null;
  isPublic?: boolean;
}

export interface RandomQuestionParams {
  categoryId?: number | null;
  difficulty?: number | null;
  count?: number;
}

const cleanParams = (params: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );

export interface CursorResult<T> {
  items: T[];
  nextCursor: number | null;
  hasMore: boolean;
}

export const quizSetApi = {
  getPublicQuizSets: async (): Promise<QuizSetDto[]> => {
    const { data } = await axiosClient.get('/api/QuizSets/public');
    return data;
  },

  getPublicQuizSetsCursor: async (cursor?: number | null, limit = 20): Promise<CursorResult<QuizSetDto>> => {
    const { data } = await axiosClient.get('/api/QuizSets/public/cursor', {
      params: { cursor, limit },
    });
    return data;
  },

  getMyQuizSets: async (): Promise<QuizSetDto[]> => {
    const { data } = await axiosClient.get('/api/QuizSets/my');
    return data;
  },

  getMyQuizSetsCursor: async (cursor?: number | null, limit = 20): Promise<CursorResult<QuizSetDto>> => {
    const { data } = await axiosClient.get('/api/QuizSets/my/cursor', {
      params: { cursor, limit },
    });
    return data;
  },

  getQuizSetDetail: async (id: number): Promise<QuizSetDetailDto> => {
    const { data } = await axiosClient.get(`/api/QuizSets/${id}`);
    return { ...data, questions: data.questions ?? [] };
  },

  getQuizSetQuestionsCursor: async (quizSetId: number, cursor?: number | null, limit = 20): Promise<CursorResult<QuestionDto>> => {
    const { data } = await axiosClient.get(`/api/QuizSets/${quizSetId}/questions/cursor`, {
      params: { cursor, limit },
    });
    return data;
  },

  getPracticeQuestions: async (quizSetId: number): Promise<QuestionDto[]> => {
    const { data } = await axiosClient.get(`/api/QuizSets/${quizSetId}/practice`);
    return data;
  },

  createQuizSet: async (payload: CreateQuizSetDto): Promise<QuizSetDto> => {
    const { data } = await axiosClient.post('/api/QuizSets', payload);
    return data;
  },

  updateQuizSet: async (id: number, payload: UpdateQuizSetDto): Promise<QuizSetDto> => {
    const { data } = await axiosClient.patch(`/api/QuizSets/${id}`, payload);
    return data;
  },

  deleteQuizSet: async (id: number): Promise<void> => {
    await axiosClient.delete(`/api/QuizSets/${id}`);
  },

  addQuestionToQuizSet: async (quizSetId: number, payload: QuestionDto): Promise<QuestionDto> => {
    const { data } = await axiosClient.post(`/api/QuizSets/${quizSetId}/questions`, payload);
    return data;
  },

  getCategories: async (): Promise<CategoryDto[]> => {
    const { data } = await axiosClient.get('/api/Questions/categories');
    return data;
  },

  getQuestions: async (): Promise<QuestionDto[]> => {
    const { data } = await axiosClient.get('/api/Questions');
    return data.items ?? data;
  },

  createQuestion: async (payload: QuestionDto): Promise<QuestionDto> => {
    const { data } = await axiosClient.post('/api/Questions', payload);
    return data;
  },

  updateQuestion: async (questionId: number, payload: QuestionDto): Promise<QuestionDto> => {
    const { data } = await axiosClient.put(`/api/Questions/${questionId}`, payload);
    return data;
  },

  deleteQuestion: async (questionId: number): Promise<void> => {
    await axiosClient.delete(`/api/Questions/${questionId}`);
  },

  // Phase 1 governance: admin-only approval workflow.
  approveQuestion: async (questionId: number): Promise<QuestionDto> => {
    const { data } = await axiosClient.post(`/api/Questions/${questionId}/approve`);
    return data;
  },

  rejectQuestion: async (questionId: number): Promise<QuestionDto> => {
    const { data } = await axiosClient.post(`/api/Questions/${questionId}/reject`);
    return data;
  },

  getRandomQuestions: async (params: RandomQuestionParams): Promise<QuestionDto[]> => {
    const { data } = await axiosClient.get('/api/Questions/random', {
      params: cleanParams({
        categoryId: params.categoryId,
        difficulty: params.difficulty,
        count: params.count ?? 5,
      }),
    });
    return data;
  },
};
