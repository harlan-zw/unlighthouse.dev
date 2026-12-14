<script setup lang="ts">
import { useToolLighthouseReport } from '../../composables/useToolLighthouseReport'

definePageMeta({
  breadcrumb: {
    icon: 'i-carbon-document-view',
    ariaLabel: 'Lighthouse Report Viewer',
  },
})

const faqs = [
  {
    question: 'How do I view a Lighthouse JSON report?',
    answer: 'Drop a Lighthouse JSON file onto the upload zone, click to browse, paste JSON directly, or load the sample report. The viewer parses the file locally in your browser and displays category scores, Lighthouse lab results, Insights, and audit groups.',
  },
  {
    question: 'How do I export a Lighthouse report as JSON?',
    answer: 'In Chrome DevTools, run a Lighthouse audit, open the report three-dot menu, and select "Save as JSON." From the CLI, run npx lighthouse <url> --output=json --output-path=report.json. You can also drop a raw PageSpeed Insights API JSON response; the viewer unwraps lighthouseResult automatically.',
  },
  {
    question: 'What information does a Lighthouse JSON report contain?',
    answer: 'Lighthouse JSON reports contain category scores (0 to 100), Lighthouse lab results (FCP, LCP, TBT, CLS, and Speed Index), Insights with estimated savings, and audits for Performance, Accessibility, Best Practices, and SEO (plus legacy PWA categories on older reports).',
  },
  {
    question: 'Can I compare multiple Lighthouse reports?',
    answer: 'This viewer inspects one report at a time. To compare runs over time, use Lighthouse CI to store history. To scan every route on a site, run Unlighthouse CLI.',
  },
  {
    question: 'Why use a Lighthouse JSON report instead of HTML?',
    answer: 'JSON reports are smaller, easier to store as CI artifacts, and simpler to diff in version control. This viewer renders category scores, Performance metrics, Insights, and audit lists cleanly in your browser without regenerating an HTML file.',
  },
  {
    question: 'Is my report uploaded to a server?',
    answer: 'No. This viewer is free, requires no signup, and parses your report locally in your browser. Your JSON file never leaves your device.',
  },
  {
    question: 'How do I share a Lighthouse JSON report?',
    answer: 'Export the JSON from Chrome DevTools, Lighthouse CLI, or the PageSpeed Insights API, then attach it to a pull request or CI artifact. Any teammate can drop the file into this viewer to inspect scores, Performance metrics, Insights, and audits.',
  },
]

useToolSeo({
  title: 'Lighthouse Report Viewer: Inspect & Share JSON Reports',
  description: 'Upload or paste a Lighthouse JSON report to inspect category scores, Performance metrics, Insights, and audits in your browser. Zero server uploads.',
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
      icon: 'i-carbon-flash',
      category: report.value.categories.performance,
    },
    {
      id: 'accessibility',
      label: 'Accessibility',
      icon: 'i-carbon-view',
      category: report.value.categories.accessibility,
    },
    {
      id: 'best-practices',
      label: 'Best Practices',
      icon: 'i-carbon-checkmark-outline',
      category: report.value.categories.bestPractices,
    },
    {
      id: 'seo',
      label: 'SEO',
      icon: 'i-carbon-search',
      category: report.value.categories.seo,
    },
    {
      id: 'agentic-browsing',
      label: 'Agentic Browsing',
      icon: 'i-carbon-chip',
      category: report.value.categories.agenticBrowsing,
    },
    {
      id: 'pwa',
      label: 'PWA',
      icon: 'i-carbon-mobile',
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

    <ToolCard icon="i-carbon-document-view" title="Report Viewer" color="emerald" max-width="max-w-5xl">
      <div v-if="report" class="flex items-center justify-end gap-1 sm:gap-2 px-4 sm:px-6 py-2">
        <span class="hidden sm:inline px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full">
          v{{ report.version }}
        </span>
        <span class="px-2 py-0.5 text-[10px] font-medium bg-muted text-muted rounded-full capitalize">
          {{ report.device }}
        </span>
        <UButton variant="ghost" color="neutral" size="xs" @click="clear">
          <UIcon name="i-carbon-close" class="w-4 h-4" />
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
            <UIcon name="i-carbon-upload" class="w-8 h-8 text-muted mb-3" aria-hidden="true" />
            <p class="text-base font-medium text-highlighted mb-2">
              Drop your Lighthouse JSON here
            </p>
            <p class="text-sm text-muted mb-4">
              or click to browse files
            </p>
            <div class="flex flex-wrap justify-center gap-2">
              <UButton variant="soft" size="sm" color="primary" @click.stop="showPasteModal = true">
                <UIcon name="i-carbon-copy" class="w-4 h-4 mr-1" />
                Paste JSON
              </UButton>
              <UButton variant="soft" size="sm" color="neutral" @click.stop="loadSample">
                <UIcon name="i-carbon-chemistry" class="w-4 h-4 mr-1" />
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
        icon="i-carbon-warning"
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
            <UIcon name="i-carbon-globe" class="w-4 h-4 text-dimmed shrink-0" />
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
            <UIcon name="i-carbon-chart-pie" class="w-4 h-4 text-primary" />
            Category Scores
          </h2>
          <ToolCategoryScores :categories="categoryDisplayData" />
        </div>

        <!-- Performance metrics -->
        <div v-if="report.performanceMetrics.length">
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-time" class="w-4 h-4 text-primary" />
            Performance metrics
          </h2>
          <ToolMetricsPanel :metrics="report.performanceMetrics" />
        </div>

        <ToolAuditList
          v-if="report.insights.length"
          :audits="report.insights"
          title="Insights"
          icon="i-carbon-idea"
        />

        <!-- Historical Opportunities -->
        <div v-if="report.opportunities.length">
          <ToolAuditList
            :audits="report.opportunities"
            title="Opportunities"
            icon="i-carbon-idea"
            empty-message="No optimization opportunities found"
          />
        </div>

        <!-- Diagnostics -->
        <div v-if="report.diagnostics.length">
          <ToolAuditList
            :audits="report.diagnostics"
            title="Diagnostics"
            icon="i-carbon-tools"
            empty-message="No diagnostic issues found"
          />
        </div>

        <!-- Passed Audits -->
        <div v-if="report.passedAudits.length">
          <ToolAuditList
            :audits="report.passedAudits"
            title="Passed audits"
            icon="i-carbon-checkmark-outline"
            empty-message="No passed audits"
          />
        </div>

        <ToolAuditList v-if="report.notApplicableAudits.length" :audits="report.notApplicableAudits" title="Not applicable" icon="i-carbon-subtract-alt" />
        <ToolAuditList v-if="report.manualAudits.length" :audits="report.manualAudits" title="Additional items to manually check" icon="i-carbon-view" />
        <ToolAuditList v-if="report.informativeAudits.length" :audits="report.informativeAudits" title="Informative audits" icon="i-carbon-information" />
        <ToolAuditList v-if="report.errorAudits.length" :audits="report.errorAudits" title="Audit errors" icon="i-carbon-warning-alt" />

        <!-- Screenshot -->
        <div v-if="report.screenshot" class="pt-4 border-t border-default">
          <h2 class="text-sm font-semibold text-highlighted mb-3 flex items-center gap-2">
            <UIcon name="i-carbon-image" class="w-4 h-4 text-primary" />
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
              <ul class="text-sm text-muted leading-relaxed space-y-1.5 list-disc list-inside">
                <li><strong>Chrome DevTools:</strong> Run Lighthouse, open the three-dot report menu, and select <strong>Save as JSON</strong>.</li>
                <li><strong>Lighthouse CLI:</strong> Run <code class="font-mono text-xs text-default">npx lighthouse &lt;url&gt; --output=json --output-path=report.json</code>.</li>
                <li><strong>PageSpeed Insights:</strong> Save the JSON response from <code class="font-mono text-xs text-default">pagespeedonline/v5/runpagespeed</code>; this viewer reads <code class="font-mono text-xs text-default">lighthouseResult</code> automatically.</li>
              </ul>
            </div>
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                2. Read scores and audits
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                Start with category scores and Lighthouse lab results for FCP, LCP, TBT, CLS, and Speed Index. Expand <strong>Insights</strong> for estimated savings by metric. Keep <strong>Passed audits</strong>, <strong>Not applicable</strong>, <strong>Informative audits</strong>, and <strong>Additional items to manually check</strong> separate.
              </p>
            </div>
            <div class="p-5 rounded-xl bg-elevated border border-default space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">
                3. Share across your team
              </h3>
              <p class="text-sm text-muted leading-relaxed">
                JSON reports are compact enough for pull requests, bug reports, and CI build artifacts. Send the file to a teammate so they can drop it here and inspect every audit locally with zero server uploads.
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
            <UButton to="/tools/lighthouse-score-calculator" variant="outline" size="sm" icon="i-carbon-calculator">
              Performance Score Calculator
            </UButton>
            <UButton to="/tools/pagespeed-insights-performance" variant="outline" size="sm" icon="i-carbon-chart-bar">
              PageSpeed Insights
            </UButton>
            <UButton to="/learn-lighthouse" variant="outline" size="sm" icon="i-carbon-book">
              Learn Lighthouse
            </UButton>
            <UButton to="/learn-lighthouse/core-web-vitals" variant="outline" size="sm" icon="i-carbon-chart-bar">
              Core Web Vitals Guide
            </UButton>
            <UButton to="/learn-lighthouse/pagespeed-insights-vs-lighthouse" variant="outline" size="sm" icon="i-carbon-compare">
              PageSpeed Insights vs Lighthouse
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
          <textarea
            v-model="pasteText"
            placeholder="Paste your Lighthouse JSON here..."
            rows="10"
            spellcheck="false"
            class="w-full rounded-lg border border-default bg-default px-3 py-2 font-mono text-xs text-highlighted placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary resize-y"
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
