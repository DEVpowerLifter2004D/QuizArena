import axios from 'axios';
import { httpClient } from '@/shared/api/httpClient';
import type {
  ActiveRoom,
  BattleRoom,
  CreateRoomBody,
  GameResult,
  PlayerAnswerReview,
  QuizDetail,
  QuizSummary,
  RoomSnapshot,
  SubmitAnswerResult,
  UpdateRoomSettingsBody,
} from '../types/battle.types';

export const battleApi = {
  openRooms: async (signal?: AbortSignal) =>
    (await httpClient.get<BattleRoom[]>('/Rooms/open', { signal })).data,
  activeRoom: async (signal?: AbortSignal) =>
    (await httpClient.get<ActiveRoom>('/Rooms/me/active', { signal })).data,
  room: async (roomId: number, signal?: AbortSignal) =>
    (await httpClient.get<BattleRoom>(`/Rooms/${roomId}`, { signal })).data,
  roomByCode: async (roomCode: string, signal?: AbortSignal) =>
    (await httpClient.get<BattleRoom>(`/Rooms/code/${encodeURIComponent(roomCode)}`, { signal })).data,
  create: async (body: CreateRoomBody) =>
    (await httpClient.post<BattleRoom>('/Rooms', body)).data,
  join: async (roomCode: string) =>
    (await httpClient.post<BattleRoom>(`/Rooms/${encodeURIComponent(roomCode)}/join`)).data,
  leave: async (roomId: number) => {
    await httpClient.post(`/Rooms/${roomId}/leave`);
  },
  ready: async (roomId: number, isReady: boolean) =>
    (await httpClient.post<BattleRoom>(`/Rooms/${roomId}/ready`, { isReady })).data,
  kick: async (roomId: number, playerId: number) => {
    await httpClient.post(`/Rooms/${roomId}/kick/${playerId}`);
  },
  transferHost: async (roomId: number, newHostId: number) =>
    (await httpClient.post<BattleRoom>(`/Rooms/${roomId}/transfer-host`, { newHostId })).data,
  updateSettings: async (roomId: number, body: UpdateRoomSettingsBody) =>
    (await httpClient.patch<BattleRoom>(`/Rooms/${roomId}/settings`, body)).data,
  start: async (roomId: number) =>
    (await httpClient.post<BattleRoom>(`/Rooms/${roomId}/start`)).data,
  gameState: async (roomId: number, signal?: AbortSignal) =>
    (await httpClient.get<RoomSnapshot>(`/Rooms/${roomId}/game-state`, { signal })).data,
  /** REST fallback only: the SignalR submit path is the primary one. */
  submitAnswer: async (roomId: number, questionId: number, chosenOptionKeys: string[]) => {
    try {
      return (await httpClient.post<SubmitAnswerResult>(`/Rooms/${roomId}/answers`, { questionId, chosenOptionKeys, chosenAnswer: '' })).data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409 && error.response.data) {
        return error.response.data as SubmitAnswerResult;
      }
      throw error;
    }
  },
  results: async (roomId: number, matchId?: string | null, signal?: AbortSignal) =>
    (await httpClient.get<GameResult[]>(`/Rooms/${roomId}/results`, { signal, params: matchId ? { matchId } : undefined })).data,
  myAnswers: async (roomId: number, matchId?: string | null, signal?: AbortSignal) =>
    (await httpClient.get<PlayerAnswerReview[]>(`/Rooms/${roomId}/my-answers`, { signal, params: matchId ? { matchId } : undefined })).data,
  reset: async (roomId: number) => {
    await httpClient.post(`/Rooms/${roomId}/reset`);
  },
  myQuizzes: async (signal?: AbortSignal) =>
    (await httpClient.get<QuizSummary[]>('/api/QuizSets/my', { signal })).data,
  publicQuizzes: async (signal?: AbortSignal) =>
    (await httpClient.get<QuizSummary[]>('/api/QuizSets/public', { signal })).data,
  quizDetail: async (quizSetId: number, signal?: AbortSignal) =>
    (await httpClient.get<QuizDetail>(`/api/QuizSets/${quizSetId}`, { signal })).data,
};

/** Read the structured 409 ACTIVE_ROOM_EXISTS payload without logging the user out. */
export function activeRoomFromError(error: unknown): ActiveRoom | null {
  if (!axios.isAxiosError(error)) return null;
  const data = error.response?.data as { activeRoom?: ActiveRoom } | undefined;
  return data?.activeRoom?.hasActiveRoom ? data.activeRoom : null;
}

/** Translate the backend's Vietnamese business messages into customer-facing English. */
export function friendlyBattleError(message: string | null | undefined, fallback = 'Something went wrong. Please try again.'): string {
  const text = (message ?? '').trim();
  if (!text) return fallback;
  const known: Array<[string, string]> = [
    ['Bạn đang tham gia một phòng khác', 'You are already in another room. Return to it or leave it first.'],
    ['Phòng đã bắt đầu hoặc kết thúc', 'This room is no longer accepting players.'],
    ['Host không cần join lại', 'You are the host of this room.'],
    ['Phòng đã đầy', 'This room is full.'],
    ['Bạn đã trong phòng', 'You are already in this room.'],
    ['Tất cả người chơi chưa sẵn sàng', 'Every player needs to be ready before the battle starts.'],
    ['Còn người chơi chưa sẵn sàng', 'Some players are not ready yet.'],
    ['Host luôn ở trạng thái sẵn sàng', 'The host is always ready.'],
    ['Bộ đề hiện tại không khả dụng cho host', 'This quiz is no longer available to the host. Choose another quiz in room settings.'],
    ['Bộ đề của phòng không còn khả dụng', 'This quiz is no longer available. Choose another quiz in room settings.'],
    ['Bộ đề chỉ có', 'This quiz does not have enough approved questions for the selected question count.'],
    ['Bạn không có quyền sử dụng bộ đề này', 'You cannot use this quiz. Choose one of your own quizzes or a public quiz.'],
    ['Số câu hỏi phải nằm', 'Question count must be between 5 and 50.'],
    ['Thời gian mỗi câu phải nằm', 'Seconds per question must be between 10 and 60.'],
    ['Bạn không có quyền xem lại trận đấu này', 'You do not have access to this match review.'],
    ['Chỉ xem lại đáp án sau khi trận đấu kết thúc', 'Answer review is available after the match ends.'],
    ['Không thể chơi lại', 'Cannot play again: another player already joined a different room. Remove them from this lobby or wait until they leave their new room.'],
    ['Một số người chơi đang tham gia phòng hoặc trận khác', 'Some players are already in another room or match. They must leave it before this battle can start.'],
    ['Trận đấu đã bắt đầu', 'This battle has already started.'],
    ['Phòng chưa có người chơi', 'This room has no players yet.'],
    ['Bộ đề chưa có câu hỏi đã được duyệt', 'This quiz has no approved questions yet.'],
    ['Chỉ host mới được bắt đầu', 'Only the host can start the battle.'],
    ['Chỉ host mới thay đổi cài đặt', 'Only the host can change the settings.'],
    ['Chỉ host mới kick', 'Only the host can remove players.'],
    ['Chỉ host mới được chuyển quyền host', 'Only the host can transfer host.'],
    ['Chỉ host mới được reset', 'Only the host can prepare a rematch.'],
    ['Không thể rời phòng khi trận đấu đang diễn ra', 'You cannot leave the room while a battle is running. Your seat stays saved until it ends.'],
    ['Không thể kick khi trận đấu đang diễn ra', 'Players cannot be removed during a battle.'],
    ['Không thể đổi host khi trận đấu đang diễn ra', 'Host cannot be transferred during a battle.'],
    ['Không thể thay đổi khi đang chơi', 'Settings cannot be changed during a battle.'],
    ['Không thể thay đổi trạng thái khi đang chơi', 'Ready status cannot change during a battle.'],
    ['Chỉ reset phòng đã kết thúc hoặc bị hủy', 'A rematch can only be prepared after a match ends.'],
    ['Bạn không trong phòng', 'You are not a member of this room.'],
    ['Bạn không trong phòng.', 'You are not a member of this room.'],
    ['Không tìm thấy', 'That room or quiz could not be found.'],
    ['Đã quá thời gian nhận câu trả lời', 'Time ran out before the answer reached the server.'],
    ['Câu hỏi đã đóng', 'This question is already closed.'],
    ['Câu hỏi không còn mở', 'This question is already closed.'],
    ['Đáp án không hợp lệ', 'That answer is not valid for this question.'],
    ['Câu hỏi không khớp', 'The question changed. Please answer the current one.'],
    ['Bạn đã trả lời câu này', 'Your answer is already locked in.'],
    ['Câu hỏi không đủ hai đáp án sai', 'Fifty-Fifty is not available for this question.'],
    ['Bạn đã dùng 50:50 trong trận này', 'You already used Fifty-Fifty this match.'],
    ['Bạn đã dùng Double Points trong trận này', 'You already used Double Points this match.'],
    ['Trận đấu không còn hoạt động', 'This battle is no longer running.'],
    ['Trận đấu đã bị hủy', 'This battle was interrupted.'],
    ['Bạn đã là host của phòng', 'You are already the host.'],
    ['Không thể kick chính bạn', 'You cannot remove yourself.'],
  ];
  for (const [needle, friendly] of known) {
    if (text.includes(needle)) return friendly;
  }
  return fallback;
}
