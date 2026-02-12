import { APIRequest } from './api-request';

class NotificationService extends APIRequest {
  search(query) {
    return this.get(this.buildUrl('/notification', query));
  }

  countUnread() {
    return this.get('/notification/total-unread');
  }

  readAll() {
    return this.put('/notification/read-all');
  }

  read(id: string) {
    return this.put(`/notification/${id}/read`);
  }
}

export const notificationService = new NotificationService();
