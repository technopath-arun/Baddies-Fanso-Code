import { Select, Button, message } from 'antd';
import { useEffect, useState } from 'react';
import { SelectUserDropdown } from '@components/user';
import { showError } from '@lib/utils';
import classNames from 'classnames';
import SelectUser from '@components/user/select-user';
import style from './mass-message-choosen-wrapper.module.scss';
import MassCompose from './mass-compose';

export function MassMessageChoosenWrapper() {
  const [isSelected, setIsSelected] = useState(false);
  const [toSource, setToSource] = useState('all-subscribers');
  const [sourceIds, setSourceIds] = useState([]);

  const onNextStep = () => {
    setIsSelected(false);
    if ((toSource === 'selected-users' || toSource === 'selected-subscribers') && !sourceIds.length) {
      showError({ message: 'Please select a user' });
      return;
    }
    setIsSelected(true);
  };

  return (
    <div className={style['mass-container']}>
      {!isSelected ? (
        <div className={style['chosen-form']}>
          <div className={style['selector-label']}>Select recipient</div>
          <Select className={style['source-selector']} value={toSource} onChange={(val) => setToSource(val)}>
            <Select.Option key="all-users" value="all-users">
              All users
            </Select.Option>
            <Select.Option key="selected-users" value="selected-users">
              Selected users
            </Select.Option>
            <Select.Option key="all-subscribers" value="all-subscribers">
              All subscribers
            </Select.Option>
            <Select.Option key="selected-subscribers" value="selected-subscribers">
              Selected subscribers
            </Select.Option>
          </Select>
          {['selected-users', 'selected-subscribers'].includes(toSource) && (
          <SelectUser
            isMultiple
            isSubscriber={toSource === 'selected-subscribers'}
            onSelect={(val) => setSourceIds(val)}
          />
          )}
          <Button className={classNames(style['chosen-btn'], 'primary')} onClick={() => onNextStep()}>Mass Messages</Button>
        </div>
      ) : <MassCompose onDiscard={() => setIsSelected(false)} toSource={toSource} sourceIds={sourceIds} />}
    </div>
  );
}

MassMessageChoosenWrapper.defaultProps = {
  massMessage: null
};
