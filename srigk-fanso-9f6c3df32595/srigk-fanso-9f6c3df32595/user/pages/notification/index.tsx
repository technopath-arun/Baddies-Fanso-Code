import Notification from '@components/notification/Notification';
import SeoMetaHead from '@components/common/seo-meta-head';

export default function NotificationPage() {
  return (
    <div className="main-container">
      <SeoMetaHead pageTitle="Notification" />
      <Notification />
    </div>
  );
}
