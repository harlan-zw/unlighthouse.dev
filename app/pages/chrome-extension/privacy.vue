<script setup lang="ts">
definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-home',
    ariaLabel: 'Home',
  },
})

useSeoMeta({
  title: 'Unlighthouse Chrome Extension Privacy Policy',
  description: 'The Unlighthouse Chrome extension audits pages in your browser. It collects no data and sends nothing to a server.',
})

const UPDATED = '2026-12-16'

const permissions = [
  { name: 'activeTab', use: 'Reads the tab where you select the toolbar button, so the panel can audit that page.' },
  { name: 'scripting', use: 'Runs a read-only function in that tab. It returns the page HTML, URL, stylesheet text, and load timings to the panel, and changes nothing on the page.' },
  { name: 'sidePanel', use: 'Shows the results in Chrome\'s side panel, beside the page.' },
  { name: 'Access to all sites (optional)', use: 'Asked for only when you select Allow every site. It lets the panel audit each page you open without selecting the toolbar button again. You can remove it in Chrome\'s extension settings.' },
]
</script>

<template>
  <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
    <header class="mb-10 pb-6 border-b border-default">
      <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-highlighted">
        Chrome extension privacy policy
      </h1>
      <p class="mt-2 font-mono text-xs text-muted">
        Updated <time :datetime="UPDATED">{{ UPDATED }}</time>
      </p>
    </header>

    <div class="space-y-10 text-default leading-relaxed">
      <section aria-labelledby="summary">
        <h2 id="summary" class="text-xl font-bold text-highlighted mb-3">
          Summary
        </h2>
        <p>
          The Unlighthouse Chrome extension collects no personal data. It audits pages inside your browser, and it sends no page content, URLs, or results to any server.
        </p>
      </section>

      <section aria-labelledby="what-it-reads">
        <h2 id="what-it-reads" class="text-xl font-bold text-highlighted mb-3">
          What the extension reads
        </h2>
        <p>
          When you open the side panel on a page, the extension reads that page's rendered HTML, its URL, the text of its stylesheets, and the load timings Chrome recorded for it, such as when content first appeared. It audits them in the panel with riplh, a Lighthouse engine compiled to WebAssembly that ships inside the extension.
        </p>
        <p class="mt-3">
          For ten seconds after it reads a page, the extension watches for new content, such as a list that loads after the page. If content arrives, it tells the panel to audit again. It changes nothing on the page.
        </p>
      </section>

      <section aria-labelledby="what-it-keeps">
        <h2 id="what-it-keeps" class="text-xl font-bold text-highlighted mb-3">
          What the extension keeps
        </h2>
        <p>
          The panel keeps the scores of the last audit of each page in memory, so it can show what changed. Chrome clears them when you close the panel. The extension stores nothing on disk and sets no cookies.
        </p>
      </section>

      <section aria-labelledby="sharing">
        <h2 id="sharing" class="text-xl font-bold text-highlighted mb-3">
          Sharing and third parties
        </h2>
        <p>
          The extension makes no network requests of its own. It has no analytics, no tracking, and no third-party services. It does not sell, transfer, or use data for any purpose.
        </p>
      </section>

      <section aria-labelledby="permissions">
        <h2 id="permissions" class="text-xl font-bold text-highlighted mb-3">
          Permissions
        </h2>
        <dl class="divide-y divide-default border-y border-default">
          <div v-for="permission in permissions" :key="permission.name" class="py-3 grid sm:grid-cols-[14rem_1fr] gap-1 sm:gap-4">
            <dt class="font-mono text-sm font-semibold text-highlighted">
              {{ permission.name }}
            </dt>
            <dd class="text-sm">
              {{ permission.use }}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="changes">
        <h2 id="changes" class="text-xl font-bold text-highlighted mb-3">
          Changes and contact
        </h2>
        <p>
          Changes to this policy appear on this page with a new date. For questions, open an issue on
          <a href="https://github.com/harlan-zw/unlighthouse/issues" target="_blank" rel="noopener" class="underline underline-offset-4 text-highlighted hover:text-primary">GitHub</a>.
          The extension's source code is public in the
          <a href="https://github.com/harlan-zw/unlighthouse/tree/main/packages/devframe" target="_blank" rel="noopener" class="underline underline-offset-4 text-highlighted hover:text-primary">Unlighthouse repository</a>.
        </p>
      </section>
    </div>
  </div>
</template>
