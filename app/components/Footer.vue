<script setup lang="ts">
import { docsVersion, versionedDocPath } from '~~/utils/docs-version'

const route = useRoute()

const links = computed(() => [
  {
    label: 'Docs',
    to: versionedDocPath('/guide/getting-started/installation', docsVersion(route.path)),
  },
  { label: 'Learn', to: '/learn-lighthouse' },
  { label: 'Tools', to: '/tools' },
  { label: 'GitHub Action', to: '/github-action' },
  { label: 'Glossary', to: '/glossary' },
  { label: 'Releases', to: '/releases' },
])

const projectLinks = [
  { label: 'GitHub', to: 'https://github.com/harlan-zw/unlighthouse' },
  { label: 'Discord', to: 'https://discord.com/invite/275mbubvgp' },
  { label: 'Sponsor', to: 'https://github.com/sponsors/harlan-zw' },
  { label: 'Agent Skill', to: 'https://skilld.dev/gh/harlan-zw/unlighthouse' },
  { label: 'llms.txt', to: '/llms.txt' },
  { label: 'gscdump', to: 'https://gscdump.com/?utm_source=unlighthouse&utm_medium=footer' },
  { label: 'skilld', to: 'https://skilld.dev' },
]

const copyrightYear = useState('footer-copyright-year', () => new Date().getFullYear())

const linkClass = 'inline-flex items-center min-h-11 lg:min-h-9 rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-primary'
</script>

<template>
  <footer class="relative z-10 mx-auto max-w-(--ui-container) px-4 sm:px-6">
    <div class="border-t-2 border-(--ui-text-highlighted) py-4">
      <div class="flex flex-wrap items-center gap-x-7 gap-y-1">
        <Logo :size="24" />
        <nav aria-label="Footer" class="flex flex-wrap items-center gap-x-5">
          <NuxtLink
            v-for="link in links"
            :key="link.label"
            :to="link.to"
            class="text-[15px] font-medium text-highlighted hover:text-primary"
            :class="linkClass"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
        <ColorModeButton verbose class="lg:ml-auto -mx-2.5 min-h-11 lg:min-h-9" />
      </div>

      <div class="mt-1 flex flex-wrap items-center justify-between gap-x-8 text-sm text-muted">
        <p class="py-2">
          © 2023-{{ copyrightYear }} Harlan Wilton,
          <!-- eslint-disable-next-line harlanzw/link-lowercase -->
          <a href="https://github.com/harlan-zw/unlighthouse/blob/main/LICENSE.md" class="hover:text-highlighted" :class="linkClass">MIT License</a>
        </p>
        <ul class="flex flex-wrap items-center gap-x-5">
          <li v-for="link in projectLinks" :key="link.label">
            <NuxtLink :to="link.to" external target="_blank" class="hover:text-highlighted" :class="linkClass">
              {{ link.label }}
            </NuxtLink>
          </li>
        </ul>
      </div>
    </div>
  </footer>
</template>
