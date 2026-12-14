<script setup lang="ts">
withDefaults(defineProps<{
  colorMode?: 'dark' | 'light'
  title?: string
  description?: string
  headline?: string
}>(), {
  colorMode: 'dark',
  title: 'Unlighthouse',
})
</script>

<template>
  <div
    class="flex flex-col justify-between relative overflow-hidden"
    :style="{
      width: '1200px',
      height: '600px',
      padding: '44px 60px',
      boxSizing: 'border-box',
      backgroundColor: colorMode === 'light' ? '#F7F6F2' : '#07080A',
      color: colorMode === 'light' ? '#111316' : '#F2EFE8',
      fontFamily: 'Bricolage Grotesque, sans-serif',
    }"
  >
    <!-- Top optical spectrum hairline -->
    <div
      :style="{
        display: 'flex',
        position: 'absolute',
        top: '0px',
        left: '0px',
        width: '1200px',
        height: '5px',
        backgroundImage: 'linear-gradient(90deg, #0EA5E9 0%, #10B981 35%, #F59E0B 68%, #F43F5E 100%)',
      }"
    />

    <!-- Subtle optical ambient glow -->
    <div
      :style="{
        display: 'flex',
        position: 'absolute',
        bottom: '-280px',
        right: '-240px',
        width: '920px',
        height: '640px',
        backgroundImage: colorMode === 'dark'
          ? 'radial-gradient(circle, rgba(16, 185, 129, 0.22) 0%, rgba(14, 165, 233, 0.08) 38%, rgba(7, 8, 10, 0) 68%)'
          : 'radial-gradient(circle, rgba(16, 185, 129, 0.16) 0%, rgba(14, 165, 233, 0.06) 38%, rgba(242, 239, 232, 0) 68%)',
      }"
    />

    <!-- Header bar -->
    <div class="relative flex flex-row items-center justify-between w-full">
      <div class="flex flex-row items-center gap-4">
        <svg width="48" height="48" viewBox="0 0 256 256" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M 76 30 Q 84 113 130 128 Q 84 143 76 226 Q 68 143 22 128 Q 68 113 76 30 Z" :fill="colorMode === 'light' ? '#111316' : '#F2EFE8'" fill-opacity="0.94" />
          <path d="M 102 30 Q 110 113 156 128 Q 110 143 102 226 Q 94 143 48 128 Q 94 113 102 30 Z" fill="#0EA5E9" fill-opacity="0.88" />
          <path d="M 128 30 Q 136 113 182 128 Q 136 143 128 226 Q 120 143 74 128 Q 120 113 128 30 Z" fill="#10B981" fill-opacity="0.88" />
          <path d="M 154 30 Q 162 113 208 128 Q 162 143 154 226 Q 146 143 100 128 Q 146 113 154 30 Z" fill="#F59E0B" fill-opacity="0.9" />
          <path d="M 180 30 Q 188 113 234 128 Q 188 143 180 226 Q 172 143 126 128 Q 172 113 180 30 Z" fill="#F43F5E" fill-opacity="0.9" />
        </svg>
        <span class="text-[30px] font-bold tracking-tight">unlighthouse</span>
      </div>
      <span
        v-if="headline"
        class="px-5 py-2 rounded-full text-[20px] font-semibold"
        :style="{
          backgroundColor: colorMode === 'light' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(52, 211, 153, 0.14)',
          color: colorMode === 'light' ? '#047857' : '#34D399',
          border: colorMode === 'light' ? '1px solid rgba(4, 120, 87, 0.25)' : '1px solid rgba(52, 211, 153, 0.28)',
        }"
      >
        {{ headline }}
      </span>
    </div>

    <!-- Main copy -->
    <div class="relative flex flex-col justify-center">
      <h1 class="text-[56px] font-bold leading-[1.08] tracking-tight my-2 max-w-[1000px]">
        {{ title }}
      </h1>
      <p
        v-if="description"
        class="text-[24px] leading-[1.42] max-w-[920px] my-2"
        :style="{ color: colorMode === 'light' ? '#525760' : '#A3A8B2' }"
      >
        {{ description }}
      </p>
    </div>

    <!-- Footer -->
    <div class="relative flex flex-row items-center justify-between w-full">
      <span class="text-[20px] font-medium" :style="{ color: colorMode === 'light' ? '#525760' : '#7D838F' }">
        unlighthouse.dev
      </span>
      <div class="flex flex-row items-center gap-3">
        <span class="w-3.5 h-3.5 rounded-full" style="background-color: #0EA5E9" />
        <span class="w-3.5 h-3.5 rounded-full" style="background-color: #10B981" />
        <span class="w-3.5 h-3.5 rounded-full" style="background-color: #F59E0B" />
        <span class="w-3.5 h-3.5 rounded-full" style="background-color: #F43F5E" />
      </div>
    </div>
  </div>
</template>
