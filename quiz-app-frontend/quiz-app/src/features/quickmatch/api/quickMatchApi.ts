import axiosClient from '../../../api/axiosClient';
import type { QuickMatchProfile, QuickMatchTopic } from '../types/quickmatch.types';

export const quickMatchApi = {
  getProfile: async (): Promise<QuickMatchProfile> => {
    const { data } = await axiosClient.get('/QuickMatch/profile');
    return data;
  },
  getTopics: async (): Promise<QuickMatchTopic[]> => {
    const { data } = await axiosClient.get('/QuickMatch/topics');
    return data;
  },
};

export default quickMatchApi;