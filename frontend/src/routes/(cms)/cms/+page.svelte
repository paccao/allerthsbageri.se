<script lang="ts">
  import CMS from '@sveltia/cms'
  import { config } from './sveltia-cms-config.ts'

  CMS.init({ config })
</script>

<svelte:head>
  <meta name="robots" content="noindex" />
  <title>CMS</title>
</svelte:head>

<div id="nc-root"></div>
