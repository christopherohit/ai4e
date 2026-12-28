<script>
  import Page from '../../.viz-build/transformer-explainer/src/routes/+page.svelte';
  import Topbar from '../../.viz-build/transformer-explainer/src/components/Topbar.svelte';
  import { isLoaded, isTextbookOpen, predictedColor } from '../../.viz-build/transformer-explainer/src/store';
  import '../../.viz-build/transformer-explainer/src/styles/app.css';
  import '../../.viz-build/transformer-explainer/src/styles/global.scss';
  isLoaded.set(true);
  isTextbookOpen.set(false);
</script>
<div id="app" style={`--min-screen-width:1180px;--min-column-width:22px;--predicted-color:${predictedColor};`}>
  <div class="transformer-toolbar"><Topbar isActive={true} /></div>
  <div class="transformer-canvas"><Page /></div>
</div>
<style>
  .transformer-toolbar { position: relative; z-index: 20; background: white; }
  /* isolation: giữ mọi lớp của hình ở dưới thanh công cụ, để danh sách “Ví dụ” mở ra không bị chữ trong hình đè lên. */
  .transformer-canvas { position: relative; isolation: isolate; height: 700px; min-width: 1180px; overflow: clip; }
  .transformer-canvas :global(.steps) { grid-template-rows: minmax(0, 1fr); }
  .transformer-canvas :global(.step) { min-height: 0; grid-template-rows: var(--title-height) minmax(0, 1fr); }
  /* Chữ ứng viên nằm tràn sang trái cột này, tiêu đề cột nằm tràn lên trên: đừng cắt (overflow) ở đây. */
  .transformer-canvas :global(.softmax .content) { min-height: 0; height: var(--content-height); }
  .transformer-canvas :global(.prob-dim) { left: 0 !important; right: 0 !important; width: 100% !important; }
  .transformer-canvas :global(.weight-popover) {
    left: 50% !important;
    top: 24px !important;
    transform: translateX(-50%) !important;
    max-width: calc(100% - 48px);
    max-height: calc(100% - 48px);
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
  }
</style>
