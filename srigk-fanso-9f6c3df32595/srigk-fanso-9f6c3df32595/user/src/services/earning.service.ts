import getConfig from 'next/config';
import { APIRequest } from './api-request';

const { publicRuntimeConfig } = getConfig();

export class EarningService extends APIRequest {
  performerStats(param?: any) {
    return this.get(this.buildUrl('/performer/earning/stats', param));
  }

  performerSearch(param?: any) {
    return this.get(this.buildUrl('/performer/earning/search', param));
  }

  performerSearchUrl() {
    return '/performer/earning/search';
  }

  performerStatsUrl() {
    return '/performer/earning/stats';
  }

  exportCsv(query: any) {
    return this.buildUrl(`${publicRuntimeConfig.API_ENDPOINT}/performer/earning/export/csv`, query);
  }
}

export const earningService = new EarningService();
