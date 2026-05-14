// import { create } from 'zustand'
// import type { QuizState, Quiz, LeaderboardEntry } from '@/features/quiz/types/quiz.types'

// interface QuizStore extends QuizState {
//   setQuiz: (quiz: Quiz) => void
//   nextQuestion: () => void
//   selectAnswer: (answerId: string) => void
//   setLeaderboard: (entries: LeaderboardEntry[]) => void
//   setStatus: (status: QuizState['status']) => void
//   reset: () => void
// }

// const initialState: QuizState = {
//   quiz: null,
//   currentQuestionIndex: 0,
//   leaderboard: [],
//   selectedAnswerId: null,
//   status: 'idle',
//   error: null,
// }

// export const useQuizStore = create<QuizStore>((set) => ({
//   ...initialState,

//   setQuiz: (quiz) => set({ quiz, status: 'active', currentQuestionIndex: 0 }),

//   nextQuestion: () =>
//     set((state) => ({
//       currentQuestionIndex: state.currentQuestionIndex + 1,
//       selectedAnswerId: null,
//     })),

//   selectAnswer: (answerId) => set({ selectedAnswerId: answerId }),

//   setLeaderboard: (leaderboard) => set({ leaderboard }),

//   setStatus: (status) => set({ status }),

//   reset: () => set(initialState),
// }))
