import { useEffect } from 'react';
import { Button } from 'antd';
import { useDispatch } from 'react-redux';
import { fetchNotificaion } from '@redux/notification/actions';
import classNames from 'classnames';
import { notificationService } from '@services/notification.service';
import NotificationListItem from './NotificationListItem';
import styles from './NotificationHeaderMenu.module.scss';

function NotificationList() {
  const dispatch = useDispatch();

  const fetchData = () => {
    dispatch(fetchNotificaion());
  };

  useEffect(() => {
    fetchData();
  }, []);

  const readAll = async () => {
    await notificationService.readAll();
    fetchData();
  };

  return (
    <div style={{ maxWidth: 550, margin: '60px auto' }}>
      <div className={classNames(styles['notification-header-container'])}>
        <b>All Notifications</b>
        <Button
          className={classNames(styles['btn-dismiss-all'])}
          onClick={readAll}
          style={{ backgroundImage: 'linear-gradient(0deg, var(--colorPrimaryLight), var(--colorPrimary))', borderColor: 'gray', color: 'white' }}
        >
          Mark as read
        </Button>
      </div>
      <NotificationListItem />
    </div>
  );
}

export default NotificationList;
