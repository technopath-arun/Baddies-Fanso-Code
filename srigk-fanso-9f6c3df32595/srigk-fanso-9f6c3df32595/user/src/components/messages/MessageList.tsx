import { ArrowLeftOutlined } from '@ant-design/icons';
import { deactiveConversation, loadMoreMessages } from '@redux/message/actions';
import {
  Avatar, Button, Select, Spin
} from 'antd';
import classNames from 'classnames';
import moment from 'moment';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Router from 'next/router';
import { useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { TickIcon } from 'src/icons';
import { IUser } from '@interfaces/user';
import ViewMediaPopupContainer from 'src/context/view-media-popup/view-media-popup-container';
import { SelectUserDropdown } from '@components/user/select-users-dropdown';
import SelectUser from '@components/user/select-user';
import { showError } from '@lib/utils';
import style from './MessageList.module.scss';
import MassCompose from './mass-compose';

const Message = dynamic(() => import('./Message'));
const Compose = dynamic(() => import('./Compose'));

function MessageList() {
  // Get Redux State
  const { conversationMap } = useSelector((state: any) => state.message);
  const [isSelected, setIsSelected] = useState(false);
  const [toSource, setToSource] = useState('all-subscribers');
  const [sourceIds, setSourceIds] = useState([]);
  const { activeConversation } = useSelector(
    (state: any) => state.conversation
  );
  const items = conversationMap[activeConversation._id]
    ? conversationMap[activeConversation._id].items || []
    : [];
  const total = conversationMap[activeConversation._id]
    ? conversationMap[activeConversation._id].total || 0
    : 0;
  const fetching = conversationMap[activeConversation._id]
    ? conversationMap[activeConversation._id].fetching || false
    : false;
  const currentUser: IUser = useSelector((state: any) => state.user.current);
  const conversation = activeConversation;
  const message = {
    items,
    total,
    fetching
  };

  // State
  const messagesRef = useRef<any>();
  const offset = useRef(0);
  const dispath = useDispatch();

  const handleScroll = (event) => {
    const canloadmore = total > items.length;
    const ele = event.target;
    if (!canloadmore) return;
    if (ele.scrollTop === 0 && conversation._id && !fetching && canloadmore) {
      offset.current += 1;
      dispath(
        loadMoreMessages({
          conversationId: conversation._id,
          limit: 25,
          offset: offset.current * 25
        })
      );
      setTimeout(() => {
        const scrollToId = document.getElementById(items[0]._id);
        scrollToId
          && scrollToId.scrollIntoView({ behavior: 'auto', block: 'center' });
      }, 1000);
    }
  };

  const renderMessages = () => {
    const recipientInfo = conversation && conversation.recipientInfo;
    const messages = message.items;
    let i = 0;
    const messageCount = messages.length;
    const tempMessages = [];
    while (i < messageCount) {
      const previous = messages[i - 1];
      const current = messages[i];
      const next = messages[i + 1];
      const isMine = current.senderId === currentUser._id;
      const currentMoment = moment(current.createdAt);
      let prevBySameAuthor = false;
      let nextBySameAuthor = false;
      let startsSequence = true;
      let endsSequence = true;
      let showTimestamp = true;

      if (previous) {
        const previousMoment = moment(previous.createdAt);
        const previousDuration = moment.duration(
          currentMoment.diff(previousMoment)
        );
        prevBySameAuthor = previous.senderId === current.senderId;

        if (prevBySameAuthor && previousDuration.as('hours') < 1) {
          startsSequence = false;
        }

        if (previousDuration.as('hours') < 1) {
          showTimestamp = false;
        }
      }

      if (next) {
        const nextMoment = moment(next.createdAt);
        const nextDuration = moment.duration(nextMoment.diff(currentMoment));
        nextBySameAuthor = next.senderId === current.senderId;

        if (nextBySameAuthor && nextDuration.as('hours') < 1) {
          endsSequence = false;
        }
      }
      if (current._id) {
        tempMessages.push(
          <Message
            key={
                current.isDeleted ? `${current._id}_deleted` : `${current._id}`
              }
            isMine={isMine}
            startsSequence={startsSequence}
            endsSequence={endsSequence}
            showTimestamp={showTimestamp}
            data={current}
            recipient={recipientInfo}
            currentUser={currentUser}
            isSubscribed={activeConversation.isSubscribed}
          />
        );
      }
      // Proceed to the next message.
      i += 1;
    }
    scrollToBottom();
    return tempMessages;
  };

  const scrollToBottom = () => {
    const ele = messagesRef.current as HTMLDivElement;
    if (ele && ele.scrollTop === ele.scrollHeight) return;
    window.setTimeout(() => {
      ele && ele.scrollTo({ top: ele.scrollHeight, behavior: 'smooth' });
    }, 400);
  };

  const onClose = () => {
    // conversation?._id && onDeactiveConversation(conversation._id);
    conversation?._id && dispath(deactiveConversation(conversation._id));
  };

  const onNextStep = () => {
    if (toSource === 'selected-users' && !sourceIds.length) {
      showError({ message: 'Please select a user' });
      return;
    }
    setIsSelected(true);
  };

  return (
    <div className={style['message-list']} onScroll={handleScroll}>
      {conversation && conversation._id ? (
        <>
          <div aria-hidden className={style['mess-recipient']}>
            <Button
              type="link"
              onClick={() => onClose()}
              className={style['close-btn']}
            >
              <ArrowLeftOutlined />
            </Button>
            <span
              className={style.recipient}
              aria-hidden
              onClick={() => conversation?.recipientInfo?.isPerformer
                && Router.push(
                  {
                    pathname: '/[profileId]',
                    query: {
                      profileId: conversation?.recipientInfo?.username
                    }
                  },
                  `/${conversation?.recipientInfo?.username}`
                )}
            >
              <Avatar
                alt="avatar"
                src={conversation?.recipientInfo?.avatar || '/no-avatar.jpg'}
              />
              {' '}
              {conversation?.recipientInfo?.name
                || conversation?.recipientInfo?.username
                || 'N/A'}
              {' '}
              {conversation?.recipientInfo?.verifiedAccount && <TickIcon />}
            </span>
          </div>
          <div
            className={style['message-list-container']}
            ref={messagesRef as any}
          >
            {fetching && (
              <div className="text-center" style={{ margin: '30px 0' }}>
                <Spin />
              </div>
            )}
            <ViewMediaPopupContainer>
              {renderMessages()}
            </ViewMediaPopupContainer>
            {!fetching && !items.length && (
              <p className="text-center" style={{ margin: '30px 0' }}>
                Let&apos;s talk
              </p>
            )}
            {!conversation.isSubscribed && (
              <Link
                href={{
                  pathname: '/[profileId]',
                  query: {
                    profileId:
                      conversation?.recipientInfo?.username
                      || conversation?.recipientInfo?._id
                  }
                }}
                as={`/${conversation?.recipientInfo?.username || conversation?.recipientInfo?._id
                }`}
              >
                <div className={style['sub-text']}>
                  Please subscribe to this creator to start the conversation!
                </div>
              </Link>
            )}
            {conversation.isBlocked && (
              <div className={style['sub-text']}>
                This creator has blocked you!
              </div>
            )}
          </div>
          <Compose
            disabled={!conversation.isSubscribed || conversation.isBlocked}
            conversation={conversation}
          />
        </>
      ) : (
        <p className="text-center" style={{ width: '100%', margin: 30 }}>
          Click on conversation to start
        </p>
      )}
    </div>
  );
}

export default MessageList;
