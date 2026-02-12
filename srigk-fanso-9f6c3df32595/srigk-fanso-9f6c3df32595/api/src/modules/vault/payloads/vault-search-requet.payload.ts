import { SearchRequest } from 'src/kernel/common';

export class VaultSearchRequestPayload extends SearchRequest {
  fromSourceId: string;

  type: string;
}
