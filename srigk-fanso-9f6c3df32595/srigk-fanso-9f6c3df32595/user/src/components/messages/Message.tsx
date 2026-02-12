/* eslint-disable no-nested-ternary */
import moment from 'moment';
import {
  Button, message, Avatar, Dropdown
} from 'antd';
import {
  KeyOutlined,
  FileImageOutlined,
  VideoCameraAddOutlined,
  DeleteOutlined,
  MoreOutlined
} from '@ant-design/icons';
import { IMessage, IUser } from '@interfaces/index';
import { videoDuration, replaceURLs, showError } from '@lib/index';
import { PreviewAudioPlayer } from '@components/file';
import { useState } from 'react';
import { tokenTransactionService } from '@services/index';
import { useDispatch, useSelector } from 'react-redux';
import Router from 'next/router';
import { updateBalance } from '@redux/user/actions';
import {
  deletePrivateMessage
} from '@redux/message/actions';
import dynamic from 'next/dynamic';
import { useViewPopup } from 'src/context/view-media-popup/view-media-popup-container';
import { ImageWithFallback } from '@components/common';
import classNames from 'classnames';
import styles from './Message.module.scss';

const VideoPlayer = dynamic(() => import('@components/video/player/video-player'));
const VideoStatusPlayer = dynamic(() => import('@components/video/player/video-player-with-file-status'));

interface IProps {
  data: IMessage;
  isMine: boolean;
  startsSequence: boolean;
  endsSequence: boolean;
  showTimestamp: boolean;
  currentUser: IUser;
  recipient: IUser;
  isSubscribed: boolean;
}

export default function Message({
  data,
  isMine,
  startsSequence,
  endsSequence,
  showTimestamp,
  isSubscribed,
  currentUser,
  recipient
}: IProps) {
  const { showPopup } = useViewPopup();
  const {
    isBought, isSale, price, type, text, files, createdAt, _id: messageId, senderId
  } = data;
  const friendlyTimestamp = moment(createdAt).format('LLLL');
  const dispatch = useDispatch();
  const user = useSelector((state: any) => state.user.current);
  const [bought, setBought] = useState(isSale && isBought);
  const images = files ? files.filter((f) => f.type === 'message-photo' || f.type === 'photo' || f.type === 'feed-photo' || f.type === 'vault-photo') : [];
  const video = files && files.find((f) => f.type === 'message-video' || f.type === 'vault-video' || f.type === 'video' || f.type === 'performer-video' || f.type === 'message-teaser');
  const teaser = files && files.find((f) => f.type === 'message-teaser');
  const audio = files && files.find((f) => f.type === 'message-audio');
  const thumbnail = files && files.find((f) => f.type === 'message-thumbnail');
  const imageThumb = images[0] && images[0].thumbnails && images[0].thumbnails[0];
  const teaserThumb = teaser?.thumbnails && teaser.thumbnails[0];
  const videoThumb = video?.thumbnails && video.thumbnails[0];
  const canView = (!isSale && isSubscribed) || (isSale && bought) || (senderId === currentUser?._id);

  const thumbUrl: string = typeof thumbnail?.url === 'string' ? thumbnail.url
    : canView
      ? (typeof images?.[0]?.url === 'string' ? images[0].url : '')
      || (typeof videoThumb === 'string' ? videoThumb : '')
      || (typeof teaserThumb === 'string' ? teaserThumb : '')
      : (typeof imageThumb === 'string' ? imageThumb : '')
      || (typeof videoThumb === 'string' ? videoThumb : '')
      || (typeof teaserThumb === 'string' ? teaserThumb : '')
      || '/leaf.jpg';

  return (
    <div
      id={data._id}
      className={[
        styles.message,
        `${isMine ? styles.mine : ''}`,
        `${startsSequence ? styles.start : ''}`,
        `${endsSequence ? styles.end : ''}`
      ].join(' ')}
    >
      {['photo', 'video'].includes(type) && (
        <div className={styles['bubble-container']}>
          {!isMine && (
            <img
              alt=""
              className={styles.avatar}
              src={recipient?.avatar || '/no-avatar.jpg'}
            />
          )}
          <div
            className={
              ['photo', 'video'].includes(type)
                ? `${styles.bubble} ${styles.media}`
                : styles.bubble
            }
            title={friendlyTimestamp}
          >
            <div
              className={
                classNames(styles['media-viewer'], {
                  [styles.blured]: !(canView || teaser || thumbnail)
                })
              }
            >
              {!canView && !teaser && (
                <div className={styles.thumbnail}>
                  <img src={thumbUrl} alt="Thumbnail" />
                </div>
              )}
              {type === 'photo' && canView && (
                <div className={styles['list-photos']}>
                  {images.map((image, index) => (
                    <ImageWithFallback
                      onClick={() => {
                        showPopup(images.map((p) => ({ ...p, type: 'photo' })), index);
                      }}
                      key={image._id}
                      options={{
                        quality: 80,
                        width: 200,
                        height: 200,
                        className: styles['photo-img']
                      }}
                      alt="gallery-photo"
                      fallbackSrc="/no-image.jpg"
                      src={image.url}
                    />
                  ))}
                </div>
              )}
              {type === 'video' && video && canView && (
                // eslint-disable-next-line react/jsx-no-useless-fragment
                <>
                  {video?.status === 'finished' ? (
                    <VideoPlayer
                      key={video._id}
                      options={{
                        playInview: true,
                        controls: true,
                        playsinline: true,
                        fluid: true,
                        poster: null,
                        sources: [
                          {
                            src: video.url,
                            type: 'video/mp4'
                          }
                        ]
                      }}
                    />
                  ) : (
                    <VideoStatusPlayer
                      target="messageId"
                      targetId={messageId}
                      fileId={video._id}
                      thumbUrl="/leaf.jpg"
                      options={{
                        autoplay: false,
                        controls: true,
                        playsinline: true,
                        fluid: true,
                        poster: '/leaf.jpg',
                        sources: [
                          {
                            src: video?.url,
                            type: 'video/mp4'
                          }
                        ]
                      }}
                    />
                  )}
                </>
              )}
              {!canView && teaser && (
                <VideoPlayer
                  key={teaser._id}
                  options={{
                    playInview: true,
                    controls: true,
                    playsinline: true,
                    fluid: true,
                    poster: null,
                    sources: [
                      {
                        src: teaser.url,
                        type: 'video/mp4'
                      }
                    ]
                  }}
                />
              )}
              {!canView && !teaser && !thumbnail && (
                <span className={styles['lock-ico']}>
                  <KeyOutlined />
                </span>
              )}
            </div>
            <div className={styles['ms-stats']}>
              <span>
                {type === 'photo' ? 'Gallery complete' : 'Video complete'}
              </span>
              <span className={styles['stat-end']}>
                {type === 'photo' ? (
                  <FileImageOutlined />
                ) : (
                  <VideoCameraAddOutlined />
                )}
                {' '}
                {type === 'photo'
                  ? images?.length
                  : videoDuration(video?.duration || 0)}
              </span>
            </div>
            {audio && <PreviewAudioPlayer source={audio?.url} />}
            <div
              className={styles.txt}
              // eslint-disable-next-line react/no-danger
              dangerouslySetInnerHTML={{ __html: replaceURLs(text) }}
            />
            {isSale && !bought && (
              <Button
                block
                className="primary"
                onClick={async () => {
                  if (user.balance < price) {
                    message.error('You have an insufficient wallet balance. Please top up.');
                    Router.push('/wallet');
                    return;
                  }
                  try {
                    await tokenTransactionService.purchaseMessage(data._id, {});
                    setBought(true);
                    dispatch(updateBalance({ token: -price }));
                  } catch (e) {
                    showError(e);
                  }
                }}
              >
                Unlock for $
                {(price || 0).toFixed(2)}
              </Button>
            )}
            {!isSale && !isSubscribed && (
              <Button
                block
                className="primary"
                onClick={() => Router.push({
                  pathname: '/[profileId]',
                  query: {
                    profileId: recipient?.username || recipient?._id
                  }
                }, `/${recipient?.username || recipient?._id}`)}
              >
                To sign
              </Button>
            )}
            {isMine && !data.isDeleted && (
              <Dropdown
                className={styles['remove-icon']}
                menu={{
                  items: [
                    {
                      key: 'delete',
                      label: (
                        <>
                          <DeleteOutlined />
                          {' '}
                          Delete
                        </>
                      ),
                      onClick: () => dispatch(deletePrivateMessage({ messageId: data._id }))
                    }
                  ]
                }}
                placement="bottomCenter"
                trigger={['click']}
              >
                <MoreOutlined />
              </Dropdown>
            )}
          </div>
          {isMine && (
            <img
              alt=""
              src={currentUser?.avatar || '/no-avatar.jpg'}
              className={styles.avatar}
            />
          )}
        </div>
      )}
      {type === 'text' && (
        <div className={styles['bubble-container']}>
          {!isMine && (
            <Avatar
              alt=""
              className={styles.avatar}
              src={recipient?.avatar || '/no-avatar.jpg'}
            />
          )}
          <div className={styles.bubble} title={friendlyTimestamp}>
            {/* eslint-disable-next-line react/no-danger */}
            <div dangerouslySetInnerHTML={{ __html: replaceURLs(text) }} />
            {audio && <PreviewAudioPlayer source={audio?.url} />}
            {isMine && !data.isDeleted && (
            <Dropdown
              className={styles['remove-icon']}
              menu={{
                items: [
                  {
                    key: 'delete',
                    label: (
                      <>
                        <DeleteOutlined />
                        {' '}
                        Delete
                      </>
                    ),
                    onClick: () => dispatch(deletePrivateMessage({ messageId: data._id }))
                  }
                ]
              }}
              placement="bottomCenter"
              trigger={['click']}
            >
              <MoreOutlined />
            </Dropdown>
            )}
          </div>
          {isMine && (
            <Avatar
              alt=""
              src={currentUser?.avatar || '/no-avatar.jpg'}
              className={styles.avatar}
            />
          )}
        </div>
      )}
      {text && type === 'broadcast' && (
        <div className={styles['bubble-container']}>
          <div
            className={styles.bubble + styles.custom}
            title={friendlyTimestamp}
          >
            {/* eslint-disable-next-line react/no-danger */}
            <div dangerouslySetInnerHTML={{ __html: replaceURLs(text) }} />
          </div>
          {isMine && <Avatar alt="" src={currentUser?.avatar || '/static/no-avatar.png'} className="avatar" />}
        </div>
      )}
      {showTimestamp && (
        <div className={styles.timestamp}>{friendlyTimestamp}</div>
      )}
    </div>
  );
}
