import type { CmsConfig } from '@sveltia/cms'

export const config: CmsConfig = {
  // Important to tell Sveltia CMS to use the explicitly passed config file.
  load_config_file: false,
  backend: { name: 'github', repo: 'paccao/allerthsbageri' },
  media_folder: 'static/uploads',
  public_folder: '/uploads',
  singletons: [
    {
      name: 'settings',
      label: '⚙️ Inställningar',
      file: 'frontend/src/content/settings.json',
      fields: [{ name: 'siteName', label: 'Namn på hemsidan', widget: 'string', required: true }],
    },
  ],
}
