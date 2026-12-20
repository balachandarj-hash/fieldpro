import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FieldPro — Field Service Management',
    short_name: 'FieldPro',
    description:
      'Manage your entire field service business from one simple platform—HVAC, plumbing, electrical, solar, appliance repair, maintenance, and more.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#1d4ed8',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
