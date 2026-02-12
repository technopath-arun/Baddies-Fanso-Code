import { useEffect, useState } from 'react';
import { Select, message, Avatar } from 'antd';
import { debounce } from 'lodash';
import { userService, subscriptionService } from 'src/services';
import styles from '../messages/MessageList.module.scss';

interface IProps {
  placeholder?: string;
  onSelect: Function;
  isSubscriber?: boolean;
  isMultiple?: boolean;
}

function SelectUser({
  placeholder,
  onSelect,
  isSubscriber,
  isMultiple
}: IProps) {
  const [fetching, setFetching] = useState(true);
  const [data, setData] = useState([]);

  const loadUsers = debounce(async (q: string) => {
    try {
      setFetching(true);
      const resp = isSubscriber ? await (await subscriptionService.search({ q, limit: 20 })).data : await (await userService.search({ q, limit: 20 })).data;
      setData(isSubscriber ? resp.data.map((s) => s?.userInfo) : resp.data);
    } catch (e) {
      const err = await e;
      message.error(err?.message || 'Error occurred, please try again later');
    } finally {
      setFetching(false);
    }
  }, 500);

  useEffect(() => {
    loadUsers('');
  }, [isSubscriber, isSubscriber]);

  return (
    <Select
      className={styles['user-selector']}
      showSearch
      mode={isMultiple ? 'multiple' : null}
      placeholder={placeholder || 'Type to search user'}
      style={{ width: '100%' }}
      onSearch={loadUsers}
      onChange={onSelect.bind(this)}
      loading={fetching}
      optionFilterProp="children"
    >
      {data && data.length > 0 && data.map((u) => (
        <Select.Option value={u._id} key={u._id} style={{ textTransform: 'capitalize' }}>
          <Avatar src={u?.avatar || '/no-avatar.jpg'} size={28} />
          {' '}
          {`${u?.name || u?.username || 'N/A'}`}
        </Select.Option>
      ))}
    </Select>
  );
}

SelectUser.defaultProps = {
  placeholder: 'Type to search user',
  isSubscriber: false,
  isMultiple: false
};

export default SelectUser;
