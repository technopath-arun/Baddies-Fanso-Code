import {
  Menu, Avatar, message, Row, Col, Button
} from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { createSelector } from 'reselect';
import Link from 'next/link';
import { fetchNotificaion, setReadItem } from '@redux/notification/actions';
import { useContext, useEffect, useState } from 'react';
import Router, { useRouter } from 'next/router';
import moment from 'moment';
import { SocketContext } from 'src/socket';
import { capitalizeFirstLetter } from '@lib/string';
import classNames from 'classnames';
import { notificationService } from '@services/notification.service';
import { INotification } from '@interfaces/notification';
import style from './NotificationHeaderMenu.module.scss';

const SEND_NOTIFICATION = 'send_notification';

function NotificationHeaderMenu() {
  const { pathname } = useRouter();
  const [read, setRead] = useState(false);
  const { socket } = useContext(SocketContext);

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
  const onReceiveNotification = (data) => {
    fetchData();
    message.success(data?.title || data?.message || 'You received a new notification');
  };

  useEffect(() => {
    fetchData();
  }, [read]);

  useEffect(() => {
    if (socket) {
      (socket as any)?.on(SEND_NOTIFICATION, onReceiveNotification);
    }
    return () => {
      (socket as any)?.off(SEND_NOTIFICATION, onReceiveNotification);
    };
  }, [socket]);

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
    if (!notification.read) {
      // goi api PUT read
      notificationService.read(notification._id);
      dispatch(setReadItem(notification._id));
    }
    redirect(notification);
  };

  const markAsRead = async () => {
    await notificationService.readAll();
    fetchData();
  };

  return (
    <Menu title="Notifications" className={style['notification-menu']}>
      <Menu.ItemGroup
        title={(
          <div className={style['title-notifcation']}>
            <b>Notifications</b>
            <span>
              <Button className={style['btn-dismiss-read-all']} onClick={markAsRead}>
                Mark as read
              </Button>
              <Link href={pathname === '/notification' ? '#' : '/notification'}>
                See all
              </Link>
            </span>
          </div>
        )}
      >
        {notifications.length > 0 ? (
          notifications.map((notification) => (
            <Menu.Item
              onClick={() => onClickItem(notification)}
              style={{ padding: 0 }}
              key={notification._id}
              className={classNames(style[`${notification.read === false ? 'notification-unread' : 'notification-read'}`])}
            >
              <Row gutter={24} className={classNames(style['notification-item'])}>
                <Col md={3}>
                  <Avatar src={notification.thumbnail || '/no-image.jpg'} />
                </Col>
                <Col md={21}>
                  <div className={classNames(style['notification-item-list'])}>
                    <div className={classNames(style.message)}>{capitalizeFirstLetter(notification.message)}</div>
                    <span className={classNames(style.time)}><small>{moment(notification.updatedAt).fromNow()}</small></span>
                  </div>
                </Col>
                <span className={classNames(style[`${notification.read === false ? 'notification-docw' : ''}`])}>{ }</span>
              </Row>
            </Menu.Item>
          ))
        ) : (
          <Menu.Item key="no-notification">There are no notifications.</Menu.Item>
        )}
      </Menu.ItemGroup>
    </Menu>
  );
}

export default NotificationHeaderMenu;
