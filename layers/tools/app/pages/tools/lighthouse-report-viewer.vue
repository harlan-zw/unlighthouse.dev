<script setup lang="ts">
import { useToolLighthouseReport } from '../../composables/useToolLighthouseReport'

definePageMeta({
  breadcrumb: {
    icon: 'i-heroicons-document-chart-bar',
    ariaLabel: 'Lighthouse Report Viewer',
  },
})

const faqs = [
  {
    question: 'How do I view a Lighthouse JSON report?',
    answer: 'Upload your Lighthouse JSON file by dragging and dropping it onto this page, clicking the upload area, or pasting the JSON content directly. The viewer will parse and display your performance scores, metrics, and audit results in an interactive format.',
  },
  {
    question: 'How do I export a Lighthouse report as JSON?',
    answer: 'In Chrome DevTools, run a Lighthouse audit then click "Save as JSON" in the report header. From the command line, run: npx lighthouse <url> --output=json --output-path=report.json. The PageSpeed Insights API also returns JSON that works with this viewer.',
  },
  {
    question: 'What information does a Lighthouse JSON report contain?',
    answer: 'Lighthouse reports include performance scores (0-100), Lighthouse Performance metrics, including LCP, CLS, and TBT, detailed audit results for performance, accessibility, best practices, SEO, and PWA categories, plus timing data, screenshots, and optimization opportunities.',
  },
  {
    question: 'Can I compare multiple Lighthouse reports?',
    answer: 'This viewer shows one report at a time. For comparing reports over time, consider Lighthouse CI which stores historical data, or export multiple JSON reports and compare the metrics manually. The Unlighthouse CLI can scan your entire site and track changes.',
  },
  {
    question: 'Why use a Lighthouse report viewer instead of the HTML report?',
    answer: 'JSON reports are smaller, easier to store, and work better with automation. This viewer provides the same visual experience as HTML reports, with additional features like dark mode, better mobile support, and the ability to quickly inspect specific audits.',
  },
  {
    question: 'Is this Lighthouse viewer free?',
    answer: 'Yes, this Lighthouse JSON viewer is completely free with no signup required. Your report data stays in your browser and is never uploaded to any server. Use it as often as you need for viewing and analyzing Lighthouse reports.',
  },
  {
    question: 'How do I share a Lighthouse JSON report?',
    answer: 'Save the audit as JSON from Chrome DevTools or Lighthouse CLI, then send the file or store it as a CI build artifact. Any teammate can drop the JSON into this viewer to inspect scores, Performance metrics, Insights, and audits without regenerating the HTML report.',
  },
  {
    question: 'How do I view a Lighthouse report online?',
    answer: 'Upload a Lighthouse JSON file, paste JSON content, or load the sample report on this page. The viewer renders category scores, Performance metrics, Insights, and audit groups directly in your browser with no installation or server upload.',
  },
]

useToolSeo({
  title: 'Lighthouse Report Viewer: Inspect & Share JSON Reports',
  description: 'Upload or paste a Lighthouse JSON report to inspect category scores, Performance metrics, Insights, and audits in your browser. Free with no uploads.',
  faqs,
})

const { report, error, loading, loadFromFile, loadFromText, clear } = useToolLighthouseReport()

const { trackUse } = useToolTracking('lighthouse-report-viewer')

watch(report, (newReport) => {
  if (newReport)
    trackUse()
})

const dropzone = ref<HTMLElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const pasteText = ref('')
const showPasteModal = ref(false)

function loadSample() {
  loading.value = true
  $fetch('/lighthouse-sample.json')
    .then((data) => {
      loadFromText(JSON.stringify(data))
    })
    .catch(() => {
      error.value = 'Failed to load sample report'
      loading.value = false
    })
}

function handleDrop(e: DragEvent) {
  isDragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file && file.type === 'application/json') {
    loadFromFile(file)
  }
  else if (file) {
    error.value = 'Please upload a JSON file'
  }
}

function handleFileSelect(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    loadFromFile(file)
  }
}

function handlePaste() {
  if (pasteText.value.trim()) {
    loadFromText(pasteText.value)
    showPasteModal.value = false
    pasteText.value = ''
  }
}

// Category data for display
const categoryDisplayData = computed(() => {
  if (!report.value)
    return []

  return [
    {
      id: 'performance',
      label: 'Performance',
      icon: 'i-heroicons-bolt',
      category: report.value.categories.performance,
    },
    {
      id: 'accessibility',
      label: 'Accessibility',
      icon: 'i-heroicons-eye',
      category: report.value.categories.accessibility,
    },
    {
      id: 'best-practices',
      label: 'Best Practices',
      icon: 'i-heroicons-check-badge',
      category: report.value.categories.bestPractices,
    },
    {
      id: 'seo',
      label: 'SEO',
      icon: 'i-heroicons-magnifying-glass',
      category: report.value.categories.seo,
    },
    {
      id: 'agentic-browsing',
      label: 'Agentic Browsing',
      icon: 'i-heroicons-cpu-chip',
      category: report.value.categories.agenticBrowsing,
    },
    {
      id: 'pwa',
      label: 'PWA',
      icon: 'i-heroicons-device-phone-mobile',
      category: report.value.categories.pwa,
    },
  ].filter(c => c.category !== null).map(c => ({
    ...c,
    label: c.category?.title || c.label,
    display: report.value!.categoryScores[c.id]!,
  }))
})
</script>

<template>
  <div class="min-h-screen">
    <ToolPageHero title="Lighthouse Report" accent="Viewer" description="Upload or paste a Lighthouse JSON report to analyze scores, Performance metrics, and audits interactively." color="emerald" />

    <ToolCard icon="i-heroicons-document-chart-bar" title="Report Viewer" color="emerald" max-width="max-w-5xl">
      <div v-if="report" class="flex items-center justify-end gap-1 sm:gap-2 px-4 sm:px-6 py-2">
        <span class="hidden sm:inline px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full">
          v{{ report.version }}
        </span>
        <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full capitalize">
          {{ report.device }}
        </span>
        <UButton variant="ghost" color="neutral" size="xs" @click="clear">
          <UIcon name="i-heroicons-x-mark" class="w-4 h-4" />
          <span class="hidden sm:inline">Clear</span>
        </UButton>
      </div>

      <!-- Upload Zone (when no report) -->
      <div v-if="!report && !loading" class="p-6">
        <!-- Dropzone -->
        <div
          ref="dropzone"
          class="relative border-2 border-dashed rounded-xl p-8 sm:p-12 text-center transition-all cursor-pointer"
          :class="isDragging
            ? 'border-emerald-500 bg-emerald-500/10'
            : 'border-default hover:border-primary/50 hover:bg-default/50'"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="handleDrop"
          @click="fileInput?.click()"
        >
          <input
            ref="fileInput"
            type="file"
            accept=".json,application/json"
            class="hidden"
            @change="handleFileSelect"
          >

          <div class="flex flex-col items-center">
            <div class="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
              <UIcon name="i-heroicons-arrow-up-tray" class="w-8 h-8 text-primary" />
            </div>
            <p class="text-base font-medium text-highlighted mb-2">
              Drop your Lighthouse JSON here
            </p>
            <p class="text-sm text-muted mb-4">
              or click to browse files
            </p>
            <div class="flex flex-wrap justify-center gap-2">
              <UButton variant="soft" size="sm" color="primary" @click.stop="showPasteModal = true">
                <UIcon name="i-heroicons-clipboard-document" class="w-4 h-4 mr-1" />
                Paste JSON
              </UButton>
              <UButton variant="soft" size="sm" color="neutral" @click.stop="loadSample">
                <UIcon name="i-heroicons-beaker" class="w-4 h-4 mr-1" />
                Load Sample
              </UButton>
            </div>
          </div>
        </div>

        <!-- How to get JSON -->
        <div class="mt-6 p-4 rounded-lg bg-muted/60 border border-default">
          <p class="text-xs font-medium text-default mb-2">
            How to export Lighthouse JSON:
          </p>
          <ol class="text-xs text-muted space-y-1 list-decimal list-inside">
            <li>Open Chrome DevTools (F12)</li>
            <li>Go to the Lighthouse tab</li>
            <li>Run an audit</li>
            <li>Click "Export" → "Save as JSON"</li>
          </ol>
        </div>
      </div>

      <ToolLoadingPill v-if="loading" message="Parsing report..." color="emerald" />

      <!-- Error -->
      <UAlert
        v-if="error"
        color="error"
        variant="subtle"
        icon="i-heroicons-exclamation-circle"
        class="mx-4 sm:mx-6 my-4"
      >
        <template #title>
          {{ error }}
        </template>
      </UAlert>

      <!-- Results -->
      <div v-if="report" class="p-4 sm:p-6 space-y-6">
        <!-- URL & Time -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-lg bg-muted/60">
          <div class="flex items-center gap-2 min-w-0">
            <UIcon name="i-heroicons-globe-alt" class="w-4 h-4 text-dimmed shrink-0" />
            <a :href="report.url" target="_blank" class="text-sm text-primary hover:underline truncate">
              {{ report.url }}
            </a>
          </div>
          <div v-if="report.fetchTime" class="text-xs text-muted shrink-0">
            {{ report.fetchTime.toLocaleString() }}
          </div>
        </div>

        <!-- Category Scores -->
        <div>
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-heroicons-chart-pie" class="w-4 h-4 text-primary" />
            Category Scores
          </h2>
          <ToolCategoryScores :categories="categoryDisplayData" />
        </div>

        <!-- Performance Metrics -->
        <div v-if="report.performanceMetrics.length">
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-heroicons-clock" class="w-4 h-4 text-primary" />
            Performance Metrics
          </h2>
          <ToolMetricsPanel :metrics="report.performanceMetrics" />
        </div>

        <ToolAuditList
          v-if="report.insights.length"
          :audits="report.insights"
          title="Insights"
          icon="i-heroicons-light-bulb"
        />

        <!-- Historical Opportunities -->
        <div v-if="report.opportunities.length">
          <ToolAuditList
            :audits="report.opportunities"
            title="Opportunities"
            icon="i-heroicons-light-bulb"
            empty-message="No optimization opportunities found"
          />
        </div>

        <!-- Diagnostics -->
        <div v-if="report.diagnostics.length">
          <ToolAuditList
            :audits="report.diagnostics"
            title="Diagnostics"
            icon="i-heroicons-wrench-screwdriver"
            empty-message="No diagnostic issues found"
          />
        </div>

        <!-- Passed Audits -->
        <div v-if="report.passedAudits.length">
          <ToolAuditList
            :audits="report.passedAudits"
            title="Passed audits"
            icon="i-heroicons-check-circle"
            empty-message="No passed audits"
          />
        </div>

        <ToolAuditList v-if="report.notApplicableAudits.length" :audits="report.notApplicableAudits" title="Not applicable" icon="i-heroicons-minus-circle" />
        <ToolAuditList v-if="report.manualAudits.length" :audits="report.manualAudits" title="Additional items to manually check" icon="i-heroicons-eye" />
        <ToolAuditList v-if="report.informativeAudits.length" :audits="report.informativeAudits" title="Informative audits" icon="i-heroicons-information-circle" />
        <ToolAuditList v-if="report.errorAudits.length" :audits="report.errorAudits" title="Audit errors" icon="i-heroicons-exclamation-triangle" />

        <!-- Screenshot -->
        <div v-if="report.screenshot" class="pt-4 border-t border-default">
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-heroicons-photo" class="w-4 h-4 text-primary" />
            Page Screenshot
          </h2>
          <div class="rounded-lg overflow-hidden border border-default max-h-[400px] overflow-y-auto">
            <img
              :src="report.screenshot.data"
              :width="report.screenshot.width"
              :height="report.screenshot.height"
              alt="Page screenshot"
              class="w-full h-auto"
            >
          </div>
        </div>

        <!-- Related Tools CTA -->
        <div class="p-4 rounded-xl bg-default border border-default">
          <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div class="text-center sm:text-left">
              <p class="text-sm font-medium text-highlighted">
                Want to investigate specific issues?
              </p>
              <p class="text-xs text-muted">
                Use our specialized tools for deeper analysis
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <UButton to="/tools/lcp-finder" variant="outline" size="sm">
                LCP Finder
              </UButton>
              <UButton to="/tools/cls-debugger" variant="outline" size="sm">
                CLS Debugger
              </UButton>
              <UButton to="/tools/lighthouse-score-calculator" variant="outline" size="sm">
                Performance Score Calculator
              </UButton>
            </div>
          </div>
        </div>
      </div>
    </ToolCard>

    <section class="px-3 sm:px-6 lg:px-8 pb-12">
      <div class="max-w-6xl mx-auto">
        <!-- Feedback -->
        <ToolFeedback tool-id="lighthouse-report-viewer" :ready="!!report" :context="{ hasReport: !!report }" />

        <!-- Export, read, and share guide -->
        <section class="mt-14 max-w-5xl mx-auto">
          <h2 class="text-xl font-semibold text-highlighted mb-4">
            How to export, read, and share a Lighthouse JSON report
          </h2>
          <div class="grid md:grid-cols-3 gap-4">
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                1. Export the JSON
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                In Chrome DevTools, run a Lighthouse audit and choose <strong>Save as JSON</strong> from the report menu. From the CLI, run <code class="font-mono text-xs text-default">npx lighthouse &lt;url&gt; --output=json --output-path=report.json</code>, or save raw PageSpeed Insights API JSON.
              </p>
            </div>
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                2. Read scores and audits
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                Check category scores and Lighthouse lab results for FCP, LCP, TBT, CLS, and Speed Index. Expand <strong>Insights</strong> for estimated savings, then review <strong>Passed audits</strong>, <strong>Not applicable</strong>, and <strong>Additional items to manually check</strong> separately.
              </p>
            </div>
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                3. Share across your team
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                Lighthouse JSON files are smaller than HTML exports and fit cleanly into pull requests and CI artifacts. Send the JSON file to teammates so they can open it locally in this viewer with zero server uploads.
              </p>
            </div>
          </div>
        </section>

        <!-- FAQ Section -->
        <ToolFaq :faqs="faqs" color="emerald" />

        <!-- Related Tools -->
        <div class="text-center mt-12">
          <p class="text-sm text-muted mb-4">
            Explore more Lighthouse tools
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <UButton to="/tools/lighthouse-score-calculator" variant="outline" size="sm" icon="i-heroicons-calculator">
              Performance Score Calculator
            </UButton>
            <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm" icon="i-heroicons-chart-bar">
              PageSpeed Insights
            </UButton>
            <UButton to="/learn-lighthouse" variant="outline" size="sm" icon="i-heroicons-academic-cap">
              Learn Lighthouse
            </UButton>
            <UButton to="/learn-lighthouse/core-web-vitals" variant="outline" size="sm" icon="i-heroicons-chart-bar">
              Core Web Vitals Guide
            </UButton>
            <UButton to="/learn-lighthouse/pagespeed-insights-vs-lighthouse" variant="outline" size="sm" icon="i-heroicons-scale">
              PSI vs Lighthouse
            </UButton>
          </div>
        </div>
      </div>
    </section>

    <!-- Paste Modal -->
    <UModal v-model:open="showPasteModal">
      <template #content>
        <div class="p-6">
          <h3 class="text-lg font-semibold mb-4">
            Paste Lighthouse JSON
          </h3>
          <UTextarea
            v-model="pasteText"
            placeholder="Paste your Lighthouse JSON here..."
            :rows="10"
            :ui="{ root: 'w-full', base: 'font-mono text-xs' }"
          />
          <div class="flex justify-end gap-2 mt-4">
            <UButton variant="ghost" @click="showPasteModal = false">
              Cancel
            </UButton>
            <UButton @click="handlePaste">
              Load Report
            </UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
