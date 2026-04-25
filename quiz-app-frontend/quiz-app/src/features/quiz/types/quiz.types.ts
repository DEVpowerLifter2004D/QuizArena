export interface Answer {
  id: string
  text: string
}

export interface Question {
  id: string
  text: string
  answers: Answer[]
  timeLimit: number
}

export interface Quiz {
  id: string
  title: string
  description: string
  questions: Question[]
  totalQuestions: number
}

export interface SubmitAnswerPayload {
  questionId: string
  answerId: string
  timeTaken: number
}

export interface LeaderboardEntry {
  userId: string
  username: string
  score: number
  rank: number
}

export interface QuizState {
  quiz: Quiz | null
  currentQuestionIndex: number
  leaderboard: LeaderboardEntry[]
  selectedAnswerId: string | null
  status: 'idle' | 'loading' | 'active' | 'finished'
  error: string | null
}
