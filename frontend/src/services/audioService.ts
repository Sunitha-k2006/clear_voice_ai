import api from './api';
import type { AnalysisResult, HistoryRecord, BackupSettings } from '../types';

export const uploadAudio = async (file: File): Promise<{ job_id: string }> => {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post('/audio/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const analyzeAudio = async (job_id: string): Promise<{ job_id: string }> => {
  const { data } = await api.post('/audio/analyze', { job_id });
  return data;
};

export const getJobStatus = async (job_id: string): Promise<{ status: string; progress: number }> => {
  const { data } = await api.get(`/audio/status/${job_id}`);
  return data;
};

export const getResult = async (job_id: string): Promise<AnalysisResult> => {
  const { data } = await api.get(`/audio/result/${job_id}`);
  return data;
};

const makeDownloadUrl = async (path: string): Promise<string> => {
  const { data } = await api.get(path, { responseType: 'blob' });
  return URL.createObjectURL(data as Blob);
};

export const getDownloadUrl = async (job_id: string, type: 'original' | 'enhanced'): Promise<string> => {
  return makeDownloadUrl(`/audio/download/${job_id}?type=${type}`);
};

export const getTranscriptDownloadUrl = async (job_id: string, format: 'txt' | 'pdf'): Promise<string> => {
  return makeDownloadUrl(`/transcript/download/${job_id}?format=${format}`);
};

export const getHistory = async (): Promise<HistoryRecord[]> => {
  const { data } = await api.get('/history');
  return data;
};

export const getHistoryRecord = async (record_id: string): Promise<AnalysisResult> => {
  const { data } = await api.get(`/history/${record_id}`);
  return data;
};

export const deleteHistoryRecord = async (record_id: string): Promise<void> => {
  await api.delete(`/history/${record_id}`);
};

export const updateBackupSettings = async (settings: BackupSettings): Promise<void> => {
  await api.patch('/settings/backup', settings);
};

export const deleteAccountData = async (): Promise<void> => {
  await api.delete('/account/data');
};

export const getProfile = async () => {
  const { data } = await api.post('/auth/profile');
  return data;
};
