import {
  Modal
} from 'antd';
import dynamic from 'next/dynamic';
import style from './video-player-view.module.scss';

const VideoPlayer = dynamic(() => (import('@components/video/player/video-player')));

interface IProps {
  src: string;
  isOpenVideoPlayer: boolean;
  handleCancel: Function;
  title: string;
  width?: number
}

export default function VideoPlayerViewModal({
  src,
  isOpenVideoPlayer,
  handleCancel,
  title,
  width = 500
}: IProps) {
  if (!isOpenVideoPlayer || !src) return null;
  return (
    <Modal
      title={title}
      open={isOpenVideoPlayer}
      onCancel={() => handleCancel()}
      width={width}
      destroyOnClose
      footer={null}
      centered
      className={style['modal-view-video']}
    >
      <VideoPlayer
        options={{
          autoplay: true,
          controls: true,
          playsinline: true,
          fluid: true,
          sources: [
            {
              src,
              type: 'video/mp4'
            }
          ]
        }}
      />
    </Modal>
  );
}
