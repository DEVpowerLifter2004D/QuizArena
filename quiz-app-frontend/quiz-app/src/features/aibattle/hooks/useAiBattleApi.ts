import axiosClient from '../../../api/axiosClient';
import type {
  AiAnalyzeRequest,
  AiAnswerRequest,
  AiAnswerResult,
  AiBattleBundle,
  AiBattleResult,
  AiChallengeRequest,
  AiFinishRequest,
  AiMaterialAnalysis,
} from '../types/aibattle.types';

const AI_BATTLE_TIMEOUT_MS = 600_000;

function post<T>(url: string, payload: unknown): Promise<T> {
  return axiosClient.post(url, payload, { timeout: AI_BATTLE_TIMEOUT_MS }).then(response => response.data as T);
}

export const useAiBattleApi = () => {
  return {
    analyze: (payload: AiAnalyzeRequest): Promise<AiMaterialAnalysis> =>
      post<AiMaterialAnalysis>('/api/aibattle/analyze', payload),

    challenge: (payload: AiChallengeRequest): Promise<AiBattleBundle> =>
      post<AiBattleBundle>('/api/aibattle/challenge', payload),

    answer: (payload: AiAnswerRequest): Promise<AiAnswerResult> =>
      post<AiAnswerResult>('/api/aibattle/answer', payload),

    finish: (payload: AiFinishRequest): Promise<AiBattleResult> =>
      post<AiBattleResult>('/api/aibattle/finish', payload),
  };
};

export default useAiBattleApi;