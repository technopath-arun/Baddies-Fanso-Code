import {
  Avatar, Menu
} from 'antd';
import { INotification } from 'src/interfaces';
import { useSelector, useDispatch } from 'react-redux';
import { useEffect, useState } from 'react';
import { createSelector } from 'reselect';
import { capitalizeFirstLetter } from '@lib/string';
import moment from 'moment';
import classNames from 'classnames';
import { fetchNotificaion, setReadItem } from '@redux/notification/actions';
import Router from 'next/router';
import dynamic from 'next/dynamic';
import { notificationService } from '@services/notification.service';
import style from './NotificationHeaderMenu.module.scss';

function NotificationListItem() {
  const [read, setRead] = useState(false);
  const notifications = useSelector(
    createSelector(
      (state: any) => state.notification.success,
      (state: any) => state.notification.error,
      (state: any) => state.notification.dataSource,
      (success, error, data) => {
        if (success && !error) return data;
        return [];
      }
    )
  ) as INotification[];

  const dispatch = useDispatch();

  const fetchData = () => {
    dispatch(fetchNotificaion());
  };

  useEffect(() => {
    fetchData();
  }, [read]);

  const redirect = (notification: INotification) => {
    if (['purchase', 'tip'].includes(notification.type)) {
      return Router.push('/creator/earning');
    }
    if (['subscribe'].includes(notification.type)) {
      return Router.push('/creator/my-subscriber');
    }
    switch (notification.refSource) {
      case 'performer':
        return Router.push(`/${notification.refId}`);
      case 'feed':
        return Router.push({
          pathname: '/post',
          query: {
            id: notification.refId
          }
        }, `/post/${notification.refId}`);
      case 'video':
        return Router.push({
          pathname: '/video',
          query: {
            id: notification.refId
          }
        }, `/video/${notification.refId}`);
      case 'product':
        return Router.push({
          pathname: '/product',
          query: {
            id: notification.refId
          }
        }, `/product/${notification.refId}`);
      case 'gallery':
        return Router.push({
          pathname: '/gallery',
          query: {
            id: notification.refId
          }
        }, `/gallery/${notification.refId}`);
      case 'stream':
        return Router.push(`/streaming/${notification.refId}`);
      default: return null;
    }
  };

  const onClickItem = (notification) => {
    setRead(true);
    if (!notification?.read) {
      // goi api PUT read
      notificationService.read(notification._id);
      dispatch(setReadItem(notification._id));
    }
    redirect(notification);
  };

  return (
    <Menu
      title="Notifications"
      className={style['notification-page']}
    >
      {notifications.length > 0 ? (
        notifications.map((notification) => (
          <Menu.Item
            onClick={() => onClickItem(notification)}
            style={{ padding: 0 }}
            key={notification._id}
            className={classNames(
              style[
                `${notification?.read === false
                  ? 'notification-unread'
                  : 'notification-read'
                }`
              ]
            )}
          >
            <div className={style['notification-item']}>
              <span>
                <Avatar size={50} src={notification.thumbnail || '/no-image.jpg'} />
              </span>
              <div className={style['notification-item-list']} style={{ color: 'var(--colorBlack)' }}>
                <div className={style.message}>
                  {capitalizeFirstLetter(notification.message)}
                </div>
                <span className={style.time}>
                  <small>{moment(notification.updatedAt).fromNow()}</small>
                </span>
              </div>
              {!notification?.read && <span className={style.unread} />}
            </div>
          </Menu.Item>
        ))
      ) : (
        <Menu.Item>There is no notification.</Menu.Item>
      )}
    </Menu>
  );
}

export default NotificationListItem;
