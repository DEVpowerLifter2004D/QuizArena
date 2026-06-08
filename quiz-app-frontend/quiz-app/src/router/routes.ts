export const ROUTES = {
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  QUIZ_SETS: '/quiz-sets',
  ROOMS: '/rooms',
  ROOM: '/rooms/:id',
  QUIZ: '/quiz/:roomId',
  NOT_FOUND: '*',
} as const
