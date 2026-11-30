import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

type ActivityPhotoProps = {
  url: string;
  alt: string;
  className?: string;
};

export default function ActivityPhoto({ url, alt, className }: ActivityPhotoProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSignedUrl(null);

    const prefix = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/activity-photos/`;
    if (!url.startsWith(prefix)) return;
    const path = url.slice(prefix.length);

    const refresh = async () => {
      const { data, error } = await supabase.storage.from('activity-photos').createSignedUrl(path, 600);
      if (active) setSignedUrl(error ? null : data.signedUrl);
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 540_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [url]);

  return signedUrl ? <img src={signedUrl} alt={alt} className={className} /> : null;
}
