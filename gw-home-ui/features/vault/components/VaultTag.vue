<script setup lang="ts">
import type { CredentialCategory } from '~/types/vault'
import { tagLabel, tagTone } from '../utils/vault-search'
import VaultIcon from './VaultIcon.vue'

defineProps<{ tag: CredentialCategory; selected: boolean; count?: number; compact?: boolean }>()
</script>

<template>
  <button class="vault-tag" :class="{ compact }" type="button" :style="{ '--tag': tagTone(tag) }" :aria-pressed="selected">
    <VaultIcon v-if="selected" name="check" />
    <span>#{{ tagLabel(tag.name) }}</span>
    <small v-if="count !== undefined">{{ count }}</small>
  </button>
</template>

<style scoped>
.vault-tag {
  display: inline-flex;
  max-width: 100%;
  min-width: 0;
  min-height: var(--button-height-small);
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-2);
  color: var(--tag);
  background: color-mix(in srgb, var(--tag) 10%, var(--color-surface));
  border: 1px solid transparent;
  border-radius: var(--radius-small);
  font-size: .8125rem;
  line-height: 1.4;
}
.vault-tag span { overflow-wrap: anywhere; }
.vault-tag small { font-size: .75rem; font-variant-numeric: tabular-nums; opacity: .88; }
.vault-tag svg { width: 13px; height: 13px; stroke-width: 2.5; }
.vault-tag:is(:hover, [aria-pressed=true]) {
  background: color-mix(in srgb, var(--tag) 17%, var(--color-surface));
  border-color: currentColor;
}
.compact { gap: var(--space-1); padding-block: 2px; }
@media (pointer: coarse), (max-width: 767px) {
  .vault-tag { min-height: 36px; }
}
</style>
