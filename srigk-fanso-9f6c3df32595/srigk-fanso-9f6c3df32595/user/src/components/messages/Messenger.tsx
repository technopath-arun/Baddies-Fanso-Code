import {
  deactiveConversation,
  deleteMessageSuccess,
  sendMessageSuccess,
  updateLastedMessage
} from '@redux/message/actions';
import { useContext, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import classNames from 'classnames';
import dynamic from 'next/dynamic';
import { SocketContext } from 'src/socket';
import style from './Messenger.module.scss';

const MessageList = dynamic(() => import('./MessageList'));
const ConversationList = dynamic(() => import('./ConversationList'));

const ViewMediaPopupContainer = dynamic(() => import('src/context/view-media-popup/view-media-popup-container'), { ssr: false });

interface IProps {
  toSource?: string;
  toId?: string;
}

function Messenger({ toSource, toId }: IProps) {
  const activeConversation = useSelector(
    (state: any) => state.conversation.activeConversation
  );
  const dispatch = useDispatch();
  const { socket } = useContext(SocketContext);

  const onMessage = (
    data: any,
    event = 'created'
  ) => {
    if (!data) {
      return;
    }
    event === 'created' && dispatch(sendMessageSuccess(data));
    // handle delete
    event === 'deleted' && dispatch(deleteMessageSuccess(data));
    // update lastest message
    event === 'created' && dispatch(updateLastedMessage(data));
  };

  useEffect(() => {
    if (!toSource && !toId) {
      dispatch(deactiveConversation());
    }
  }, []);

  useEffect(() => {
    socket
      && socket.on('message_created', (data) => onMessage(data, 'created'));
    socket
      && socket.on('message_deleted', (data) => {
        onMessage(data, 'deleted');
      });

    return () => {
      socket
        && socket.off('message_created', (data) => onMessage(data, 'created'));
      socket
        && socket.off('message_deleted', (data) => {
          onMessage(data, 'deleted');
        });
    };
  }, [socket]);

  return (
    <div className={style.messenger}>
      <div
        className={classNames(style.sidebar, {
          [style.active]: !!activeConversation._id
        })}
      >
        <ConversationList toSource={toSource} toId={toId} />
      </div>
      <div
        className={classNames(style['chat-content'], {
          [style.active]: activeConversation._id
        })}
      >
        <ViewMediaPopupContainer>
          <MessageList />
        </ViewMediaPopupContainer>
      </div>
    </div>
  );
}

Messenger.defaultProps = {
  toSource: '',
  toId: ''
};

export default Messenger;
