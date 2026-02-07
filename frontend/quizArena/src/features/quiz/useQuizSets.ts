// features/quiz/useQuizSets.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { quizSetApi } from '../quiz/Quizset.api';
import type { CreateQuizSetDto, UpdateQuizSetDto, QuestionDto } from '../quiz/Quizset.types';

export const useQuizSets = () => {
  const queryClient = useQueryClient();

  // Lấy public quiz sets
  const publicQuizSets = useQuery({
    queryKey: ['quizSets', 'public'],
    queryFn: quizSetApi.getPublicQuizSets,
  });

  // Lấy quiz sets của user
  const myQuizSets = useQuery({
    queryKey: ['quizSets', 'my'],
    queryFn: quizSetApi.getMyQuizSets,
  });

  // Tạo quiz set mới
  const createQuizSet = useMutation({
    mutationFn: quizSetApi.createQuizSet,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizSets'] });
    },
  });

  // Update quiz set
  const updateQuizSet = useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateQuizSetDto }) =>
      quizSetApi.updateQuizSet(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizSets'] });
    },
  });

  // Xóa quiz set
  const deleteQuizSet = useMutation({
    mutationFn: quizSetApi.deleteQuizSet,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizSets'] });
    },
  });

  return {
    publicQuizSets,
    myQuizSets,
    createQuizSet,
    updateQuizSet,
    deleteQuizSet,
  };
};

// Hook riêng cho quiz set detail
export const useQuizSetDetail = (id: number) => {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['quizSet', id],
    queryFn: () => quizSetApi.getQuizSetDetail(id),
    enabled: !!id,
  });

  // Thêm câu hỏi
  const addQuestion = useMutation({
    mutationFn: (questionDto: QuestionDto) =>
      quizSetApi.addQuestionToQuizSet(id, questionDto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizSet', id] });
    },
  });

  return { quizSet: data, isLoading, error, addQuestion };
};