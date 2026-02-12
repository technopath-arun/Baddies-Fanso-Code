/* eslint-disable no-await-in-loop */
import {
  useState, useCallback, useRef, useReducer,
  useEffect
} from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Input, Popover, Button, message, Modal, Upload
} from 'antd';
import {
  SwapOutlined,
  UploadOutlined,
  DeleteOutlined,
  PictureOutlined,
  VideoCameraAddOutlined,
  DollarOutlined,
  AudioOutlined,
  SmileOutlined
} from '@ant-design/icons';
import { messageService } from '@services/index';
import { IConversation } from 'src/interfaces';
import {
  sendMessageSuccess,
  deactiveConversation,
  updateLastedMessage
} from '@redux/message/actions';
import { convertBlobUrlToFile, showError } from '@lib/index';
import classNames from 'classnames';
import dynamic from 'next/dynamic';
import { PreviewAudioPlayer } from '@components/file';
import AudioRecorder from '@components/file/audio-recorder';
import { useRouter } from 'next/router';
import MessageUploadList from './MessageUploadMedia';
import { MessagePriceForm } from './set-price-form';
import styles from './Compose.module.scss';

const Emotions = dynamic(() => import('@components/common/emotions'), {
  ssr: false
});

interface IProps {
  conversation: IConversation;
  disabled: boolean;
}

function Compose({ conversation, disabled }: IProps) {
  const user = useSelector((state: any) => state.user.current);
  const [mediaType, setMediaType] = useState('text');
  const [openMediaUpload, setOpenUpload] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [openPriceModal, setOpenPriceModal] = useState(false);
  const [isSale, setSale] = useState(false);
  const [price, setPrice] = useState(null);
  const [teaserFile, setTeaser] = useState(null);
  const [thumbnailFile, setThumbnail] = useState(null);
  const [audioFile, setAudio] = useState(null);
  const [openAudioRecorder, setOpenAudio] = useState(false);
  const [_, forceUpdate] = useReducer((x) => x + 1, 0);
  const dispatch = useDispatch();
  const router = useRouter();
  const _input = useRef() as any;

  const resetState = () => {
    setMediaType('text');
    setOpenUpload(false);
    setSubmitting(false);
    setText('');
    setFiles([]);
    setSale(false);
    setPrice(null);
    setTeaser(null);
    setAudio(null);
    setThumbnail(null);
  };

  const onUploading = (file, resp: any) => {
    // eslint-disable-next-line no-param-reassign
    file.percent = resp.percentage;
    // eslint-disable-next-line no-param-reassign
    if (file.percent === 100) file.status = 'done';
    forceUpdate();
  };

  const onSubmit = async () => {
    if (openMediaUpload && !files.length) {
      message.error('Select a media');
      return;
    }
    setSubmitting(true);
    try {
      const fileIds = [];
      // eslint-disable-next-line no-restricted-syntax
      for (const fileItem of files) {
        if (fileItem._id) {
          fileIds.push(fileItem.fileId);
          // eslint-disable-next-line no-continue
          continue;
        }
        fileItem.status = 'uploading';
        let resp = null;
        if (fileItem.type.indexOf('image') > -1 && user.isPerformer && isSale) {
          resp = await messageService.uploadPrivatePhoto(fileItem, {}, (r) => onUploading(fileItem, r));
        } else if (
          (fileItem.type.indexOf('image') > -1 && !user.isPerformer)
          || (fileItem.type.indexOf('image') > -1 && user.isPerformer && !isSale)
        ) {
          resp = await messageService.uploadPublicPhoto(fileItem, {}, (r) => onUploading(fileItem, r));
        } else {
          resp = await messageService.uploadVideo(fileItem, {}, (r) => onUploading(fileItem, r));
        }
        fileItem.status = 'done';
        fileIds.push(resp.data._id);
      }
      const teaser = teaserFile
        && ((await messageService.uploadTeaser(
          teaserFile,
          {},
          () => null
        )) as any);
      teaserFile && fileIds.push(teaser.data._id);
      const thumbnail = thumbnailFile
        && ((await messageService.uploadPublicThumbnail(
          thumbnailFile,
          {},
          () => null
        )) as any);
      thumbnail && fileIds.push(thumbnail.data._id);
      const _convertedBlobAudioFile = audioFile
        && (await convertBlobUrlToFile(
          audioFile,
          `message_audio_${new Date().getTime()}`
        ));
      const audio = audioFile
        && ((await messageService.uploadAudio(
          _convertedBlobAudioFile,
          {},
          () => null
        )) as any);
      audio && fileIds.push(audio.data._id);
      const resp = await messageService.sendMessage(conversation._id, {
        text,
        fileIds,
        isSale,
        price: !isSale ? 0 : price,
        type: mediaType
      });
      resetState();
      _input.current && _input.current.focus();
      dispatch(sendMessageSuccess(resp.data));
      dispatch(updateLastedMessage(resp.data));
    } catch (e) {
      setSubmitting(false);
      showError(e);
    }
  };

  const onKeyDown = (evt) => {
    if (evt.keyCode === 13) {
      onSubmit();
    }
  };

  const onChangeSale = (data) => {
    setSale(data.isSale);
    setPrice(data.price);
    setOpenPriceModal(false);
  };

  const handleOpenUpload = (t: 'video' | 'photo') => {
    if (mediaType === t) {
      setOpenUpload(false);
      setMediaType('text');
      setSale(false);
      setPrice(0);
    } else {
      setMediaType(t);
      setOpenUpload(true);
      if (t === 'photo') {
        setTeaser(null);
      }
      if (t === 'video') {
        setThumbnail(null);
      }
    }
  };

  const onSelectTeaser = (file) => {
    const valid = file.size / 1024 / 1024 < 100;
    if (!valid) {
      message.error('The teaser must be less than 100 MB!');
      return false;
    }
    setTeaser(file);
    return true;
  };

  const onSelectThumbnail = (file) => {
    const valid = file.size / 1024 / 1024 < 20;
    if (!valid) {
      message.error('Thumbnail must be less than 20 MB!');
      return false;
    }
    setThumbnail(file);
    return true;
  };

  const onDiscard = () => {
    dispatch(deactiveConversation(conversation._id));
  };

  useEffect(() => {
    if (router.query?.type) {
      setMediaType(router.query.type.toString());
      setOpenUpload(true);
    }
  }, []);

  return (
    <div className={styles['message-compose-form']}>
      {user.isPerformer && ['photo', 'video'].includes(mediaType) && (
        <div className={styles['top-btn-groups']}>
          <Button
            disabled={submitting}
            className={classNames(
              styles['btn-groups-item'],
              styles['preview-btn'],
              {
                [styles.active]: teaserFile || thumbnailFile
              }
            )}
          >
            {teaserFile || thumbnailFile ? (
              <Upload
                className={styles['btn-groups-upload']}
                customRequest={() => true}
                accept={mediaType === 'video' ? 'video/*' : 'image/*'}
                beforeUpload={(f) => (mediaType === 'video'
                  ? onSelectTeaser(f)
                  : onSelectThumbnail(f))}
                multiple={false}
                showUploadList={false}
                listType="picture"
              >
                <SwapOutlined />
                Change preview
              </Upload>
            ) : (
              <Upload
                className={styles['btn-groups-upload']}
                customRequest={() => true}
                accept={mediaType === 'video' ? 'video/*' : 'image/*'}
                beforeUpload={(f) => (mediaType === 'video'
                  ? onSelectTeaser(f)
                  : onSelectThumbnail(f))}
                multiple={false}
                showUploadList={false}
                listType="picture"
              >
                <UploadOutlined />
                Insert preview
              </Upload>
            )}
          </Button>
          {!conversation?.recipientInfo?.isPerformer && (
            <Button
              disabled={submitting}
              onClick={() => setOpenPriceModal(true)}
              className={
                isSale
                  ? `${styles['btn-groups-item']} ${styles['sale-btn']} ${styles.active}`
                  : `${styles['btn-groups-item']} ${styles['sale-btn']}`
              }
            >
              {!isSale ? 'Public' : `$${price}`}
            </Button>
          )}
        </div>
      )}
      {openMediaUpload && (
        <MessageUploadList
          onFilesSelected={(_files) => setFiles(_files)}
          type={mediaType}
        />
      )}
      <Input.TextArea
        className={styles['compose-text-area']}
        placeholder="Message"
        rows={3}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        value={text}
        maxLength={500}
        onKeyDown={onKeyDown}
        disabled={disabled || submitting}
        ref={_input}
      />
      {audioFile && (
        <div className={styles['audio-player']}>
          <PreviewAudioPlayer source={audioFile} />
          &nbsp;
          <Button onClick={() => setAudio(null)}>
            <DeleteOutlined />
          </Button>
        </div>
      )}
      <AudioRecorder
        getTimeRecord={(t) => console.log(t)}
        isActive={openAudioRecorder}
        onStartStopRecord={(s) => console.log(s)}
        onFinish={(file) => setAudio(file)}
        onClose={() => setOpenAudio(false)}
      />
      <div className={styles['bottom-btn-groups']}>
        <div className={styles['grp-left']}>
          <Button
            disabled={disabled || submitting}
            onClick={() => handleOpenUpload('photo')}
            className={classNames(styles['btn-group-items'], {
              [styles.active]: mediaType === 'photo'
            })}
          >
            <PictureOutlined />
          </Button>
          {user.isPerformer && (
            <>
              <Button
                disabled={disabled || submitting}
                onClick={() => handleOpenUpload('video')}
                className={
                  mediaType === 'video'
                    ? `${styles.active} ${styles['btn-group-items']}`
                    : styles['btn-group-items']
                }
              >
                <VideoCameraAddOutlined />
              </Button>
              {!conversation?.recipientInfo?.isPerformer && (
                <Button
                  disabled={disabled || submitting}
                  onClick={() => setOpenPriceModal(true)}
                  className={classNames(styles['btn-group-items'], {
                    [styles.active]: openPriceModal
                  })}
                >
                  <DollarOutlined />
                </Button>
              )}
              <Button
                disabled={disabled || submitting}
                onClick={() => setOpenAudio(!openAudioRecorder)}
                className={classNames(styles['btn-group-items'], {
                  [styles.active]: openAudioRecorder
                })}
              >
                <AudioOutlined />
              </Button>
            </>
          )}
          <Popover
            destroyTooltipOnHide={false}
            className="emotion-popover"
            content={(
              <Emotions
                onEmojiClick={(emoji) => setText(`${text} ${emoji} `)}
              />
            )}
            trigger={['click']}
          >
            <Button
              disabled={disabled || submitting}
              className={styles['btn-group-items']}
            >
              <SmileOutlined />
            </Button>
          </Popover>
        </div>
        <div className={styles['grp-right']}>
          <Button
            className={classNames(styles['secondary-btn'], 'secondary')}
            onClick={() => onDiscard()}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            disabled={disabled || submitting}
            loading={submitting}
            className={classNames(styles['primary-btn'], 'primary')}
            onClick={() => onSubmit()}
          >
            Send
          </Button>
        </div>
      </div>
      {openPriceModal && (
        <Modal
          key="tip_performer"
          className={styles['message-price-modal']}
          title={null}
          width={500}
          open={openPriceModal}
          onOk={() => setOpenPriceModal(false)}
          footer={null}
          onCancel={() => setOpenPriceModal(false)}
        >
          <MessagePriceForm
            price={price}
            isSale={isSale}
            onFinish={onChangeSale}
            onClose={() => setOpenPriceModal(false)}
          />
        </Modal>
      )}
    </div>
  );
}

export default Compose;
