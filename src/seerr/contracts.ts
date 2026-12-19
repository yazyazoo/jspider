import type { MediaKind } from '../domain/models';

export const SEERR_REQUEST_FILTERS = [
  'all', 'approved', 'available', 'pending', 'processing', 'unavailable', 'failed', 'deleted',
] as const;

export type SeerrRequestFilter = typeof SEERR_REQUEST_FILTERS[number];

export interface SeerrConnection {
  baseUrl: string;
  configured: boolean;
}

export interface SeerrRequestItem {
  requestId: number;
  tmdbId: number;
  mediaKind: MediaKind;
  title: string;
  year: string;
  posterUrl: string;
  status: string;
  canApprove: boolean;
  itemUrl: string;
}

export interface SeerrRequestPage {
  items: SeerrRequestItem[];
  total: number;
  offset: number;
  limit: number;
}
