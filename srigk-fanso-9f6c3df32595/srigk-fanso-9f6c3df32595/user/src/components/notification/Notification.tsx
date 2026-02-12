import InfiniteScroll from 'react-infinite-scroll-component';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect } from 'react';
import { fetchNotificaion, addNotificaion } from '@redux/notification/actions';
import { Skeleton } from 'antd';
import { createSelector } from 'reselect';
import NotificationList from './NotificationList';

function Notification() {
  const notificationIds = useSelector(
    createSelector(
      (state: any) => state.notification.success,
      (state: any) => state.notification.error,
      (state: any) => state.notification.notificationIds,
      (success, error, data) => {
        if (success && !error) return data;
        return [];
      }
    )
  );

  const canloadmore = useSelector(
    createSelector(
      (state: any) => state.notification.loading,
      (state: any) => state.notification.total,
      (state: any) => state.notification.notificationIds,
      (loading, total, data) => {
        if (loading || data.length >= total) return false;
        return true;
      }
    )
  );

  const dispatch = useDispatch();

  const loadMore = () => {
    dispatch(addNotificaion());
  };

  const fetchData = () => {
    dispatch(fetchNotificaion());
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <InfiniteScroll
      hasMore={canloadmore}
      next={loadMore}
      dataLength={notificationIds.length}
      loader={<Skeleton avatar paragraph={{ rows: 1 }} active />}
    >
      <NotificationList />
    </InfiniteScroll>
  );
}

export default Notification;
