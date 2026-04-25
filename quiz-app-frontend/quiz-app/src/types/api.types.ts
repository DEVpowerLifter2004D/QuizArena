export interface ApiResponse<T> {
  data: T
  message: string
  success: boolean
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export type AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed'

export type Nullable<T> = T | null
