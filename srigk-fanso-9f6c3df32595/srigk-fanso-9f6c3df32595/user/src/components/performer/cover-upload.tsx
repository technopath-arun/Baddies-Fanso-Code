import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { performerService } from '@services/performer.service';
import { IPerformer } from '@interfaces/performer';
import { Button } from 'antd';

const UploadFilesModal = dynamic(() => import('@components/vault/upload-files-modal'), { ssr: false });

interface IProps {
  image: string;
  onUploaded: Function;
  performer: IPerformer;
}

export function CoverUpload({
  image, onUploaded, performer
}: IProps) {
  const [loading, setLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState(image || '/static/default-banner.jpg');

  const beforeUpload = async (_files) => {
    const file = _files && _files[0];
    if (!file) return;
    if (file._id) {
      await performerService.updateMe({ ...performer, coverId: file._id, coverPath: file.path });
      onUploaded(file);
      return;
    }
    setLoading(true);
    const resp = await performerService.uploadAvatar(file, {}, (r) => { }) as any;
    onUploaded(resp.data);
    setLoading(false);
  };

  useEffect(() => {
    image && setImageUrl(image);
  }, [image]);

  // handleChange = (info) => {
  //   const { onUploaded } = this.props;
  //   if (info.file.status === 'uploading') {
  //     this.setState({ loading: true });
  //     return;
  //   }
  //   if (info.file.status === 'done') {
  //     // Get this url from response in real world.
  //     getBase64(info.file.originFileObj, (imageUrl) => {
  //       this.setState({
  //         imageUrl,
  //         loading: false
  //       });
  //       onUploaded
  //         && onUploaded({
  //           response: info.file.response,
  //           base64: imageUrl
  //         });
  //     });
  //   }
  // };

  // onPreview = async (file) => {
  //   let src = file.url;
  //   if (!src) {
  //     src = await new Promise((resolve) => {
  //       const reader = new FileReader();
  //       reader.readAsDataURL(file.originFileObj);
  //       reader.onload = () => resolve(reader.result);
  //     });
  //   }
  //   const image = new Image();
  //   image.src = src;
  //   const imgWindow = window.open(src);
  //   imgWindow.document.write(image.outerHTML);
  // };

  return (
    <UploadFilesModal
      key="upload-thumb"
      btnLabel={(
        <Button className="cover-grp">
          Edit Cover
        </Button>
      )}
      multiple={false}
      disabled={loading}
      vaultType="photo"
      // action={feedService.getThumbnailUploadUrl()}
      onSubmit={beforeUpload}
    />
  );
}

export default CoverUpload;
