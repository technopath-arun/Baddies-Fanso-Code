/* eslint-disable no-await-in-loop */
import { useState, useCallback, useRef } from 'react';
import { useSelector } from 'react-redux';
import {
  Input, Popover, Button, message, Modal, Upload
} from 'antd';
import {
  SwapOutlined, UploadOutlined,
  PictureOutlined, VideoCameraAddOutlined, DollarOutlined,
  SmileOutlined, AudioOutlined, DeleteOutlined
} from '@ant-design/icons';
import { messageService } from '@services/index';
import { IUser } from 'src/interfaces';
import classNames from 'classnames';
import dynamic from 'next/dynamic';
import { convertBlobUrlToFile } from '@lib/index';
import { PreviewAudioPlayer } from '@components/file';
import AudioRecorder from '@components/file/audio-recorder';
import { MessagePriceForm } from './set-price-form';
import styles from './Compose.module.scss';
import MessageUploadList from './MessageUploadMedia';

const Emotions = dynamic(() => import('@components/common/emotions'), {
  ssr: false
});

interface IProps {
  toSource: string;
  sourceIds: string[];
  onDiscard: Function;
}

export function MassCompose({ toSource, sourceIds, onDiscard }: IProps) {
  const user: IUser = useSelector((state: any) => state.user.current);
  const [mediaType, setMediaType] = useState('text');
  const [openMediaUpload, setOpenUpload] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [openPriceModal, setOpenPriceModal] = useState(false);
  const [audioFile, setAudio] = useState(null);
  const [isSale, setSale] = useState(false);
  const [price, setPrice] = useState(null);
  const [teaserFile, setTeaser] = useState(null);
  const [thumbnailFile, setThumbnail] = useState(null);
  const [, updateState] = useState();
  const forceUpdate = useCallback(() => updateState({} as any), []);
  const [openAudioRecorder, setOpenAudio] = useState(false);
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
    if (!text) {
      message.error('Enter your message');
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
          resp = await messageService.uploadPrivatePhoto(
            fileItem,
            {},
            (r) => onUploading(fileItem, r)
          );
        } else if ((fileItem.type.indexOf('image') > -1 && !user.isPerformer) || (fileItem.type.indexOf('image') > -1 && user.isPerformer && !isSale)) {
          resp = await messageService.uploadPublicPhoto(
            fileItem,
            {},
            (r) => onUploading(fileItem, r)
          );
        } else {
          resp = await messageService.uploadVideo(
            fileItem,
            {},
            (r) => onUploading(fileItem, r)
          );
        }
        fileItem.status = 'done';
        fileIds.push(resp.data._id);
      }
      const teaser = teaserFile && await messageService.uploadTeaser(
        teaserFile,
        {},
        () => null
      ) as any;
      teaser && fileIds.push(teaser.data._id);
      const thumbnail = thumbnailFile && await messageService.uploadPublicThumbnail(
        thumbnailFile,
        {},
        () => null
      ) as any;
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
      await messageService.massMessage({
        text,
        toSource,
        sourceIds,
        fileIds,
        isSale,
        price: !isSale ? 0 : price,
        type: mediaType
      });
      message.success('Sent message successfully');
      resetState();
      _input.current && _input.current.focus();
    } catch (e) {
      setSubmitting(false);
      const err = await e;

      if (err?.message === 'Entity is not found') {
        message.error('Not found');
      } else {
        message.error(err?.message || 'Error occurred, please try again later');
      }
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
            {(teaserFile || thumbnailFile) ? (
              <Upload
                customRequest={() => true}
                accept={mediaType === 'video' ? 'video/*' : 'image/*'}
                beforeUpload={(f) => (mediaType === 'video' ? onSelectTeaser(f) : onSelectThumbnail(f))}
                multiple={false}
                showUploadList={false}
                listType="picture"
              >
                <SwapOutlined />
                Change preview
              </Upload>
            ) : (
              <Upload
                customRequest={() => true}
                accept={mediaType === 'video' ? 'video/*' : 'image/*'}
                beforeUpload={(f) => (mediaType === 'video' ? onSelectTeaser(f) : onSelectThumbnail(f))}
                multiple={false}
                showUploadList={false}
                listType="picture"
              >
                <UploadOutlined />
                Insert preview
              </Upload>
            )}
          </Button>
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
        </div>
      )}
      {openMediaUpload && <MessageUploadList onFilesSelected={(_files) => setFiles(_files)} type={mediaType} />}
      <Input.TextArea
        className={styles['compose-text-area']}
        placeholder="Message"
        rows={3}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        value={text}
        maxLength={500}
        onKeyDown={onKeyDown}
        disabled={submitting}
        ref={_input}
      />
      <p className={styles['text-center']}><small>Type &quot;FNAME&quot; to replace user&apos;s Display Name</small></p>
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
            disabled={submitting}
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
                disabled={submitting}
                onClick={() => handleOpenUpload('video')}
                className={
                  mediaType === 'video'
                    ? `${styles.active} ${styles['btn-group-items']}`
                    : styles['btn-group-items']
                }
              >
                <VideoCameraAddOutlined />
              </Button>
              <Button
                disabled={submitting}
                onClick={() => setOpenPriceModal(true)}
                className={classNames(styles['btn-group-items'], {
                  [styles.active]: openPriceModal
                })}
              >
                <DollarOutlined />
              </Button>
              <Button
                disabled={submitting}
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
            className={styles['btn-group-items']}
            content={(
              <Emotions onEmojiClick={(emoji) => setText(`${text} ${emoji} `)} />
            )}
            trigger="click"
          >
            <Button disabled={submitting}><SmileOutlined /></Button>
          </Popover>
        </div>
        <div className={styles['grp-right']}>
          <Button className={classNames(styles['secondary-btn'], 'secondary')} onClick={() => onDiscard()} disabled={submitting}>Cancel</Button>
          <Button disabled={submitting} loading={submitting} className={classNames(styles['primary-btn'], 'primary')} onClick={() => onSubmit()}>Send</Button>
        </div>
      </div>
      <Modal
        key="tip_performer"
        className={styles['message-price-modal']}
        title={null}
        width={500}
        visible={openPriceModal}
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
    </div>
  );
}

export default MassCompose;
