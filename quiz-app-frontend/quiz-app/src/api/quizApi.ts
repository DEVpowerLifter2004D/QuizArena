// import axiosClient from './axiosClient'
// import type { Quiz, SubmitAnswerPayload, LeaderboardEntry } from '@/features/quiz/types/quiz.types'
// import type { ApiResponse } from '@/types/api.types'

// export const quizApi = {
//   getQuizById: async (id: string): Promise<ApiResponse<Quiz>> => {
//     const { data } = await axiosClient.get(`/quizzes/${id}`)
//     return data
//   },

//   getQuizzes: async (): Promise<ApiResponse<Quiz[]>> => {
//     const { data } = await axiosClient.get('/quizzes')
//     return data
//   },

//   submitAnswer: async (roomId: string, payload: SubmitAnswerPayload): Promise<ApiResponse<{ correct: boolean; points: number }>> => {
//     const { data } = await axiosClient.post(`/rooms/${roomId}/answer`, payload)
//     return data
//   },

//   getLeaderboard: async (roomId: string): Promise<ApiResponse<LeaderboardEntry[]>> => {
//     const { data } = await axiosClient.get(`/rooms/${roomId}/leaderboard`)
//     return data
//   },
// }
